"""Crew Availability Check: 30-day SMS + email check-ins sent through a slow (1 per 3 min) queue."""
import asyncio
import hmac
import io
import os
import secrets
import time
import uuid
import logging
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import List, Optional

import httpx
import qrcode
from PIL import Image, ImageDraw
from fastapi import APIRouter, Depends, File, Header, HTTPException, Query, Request, UploadFile, Response
from pydantic import BaseModel

from server import db, require_admin, put_object, get_object, APP_NAME, MSG91_AUTH_KEY, ACTIVE_FILTER, _parse_dmy, _msg91_mobile

router = APIRouter(prefix="/api")
logger = logging.getLogger("availability")

CYCLE = timedelta(days=30)
SEND_GAP = 180
RETRY_DELAY = timedelta(minutes=10)
MAX_RETRIES = 3
RUN_WINDOW = 14 * 60
SMS_TEMPLATE = (os.environ.get("MSG91_AVAIL_SMS_TEMPLATE_ID") or "").strip()
EMAIL_TEMPLATE = (os.environ.get("MSG91_AVAIL_EMAIL_TEMPLATE_ID") or "").strip()
EMAIL_DOMAIN = (os.environ.get("MSG91_EMAIL_DOMAIN") or "").strip()
EMAIL_FROM = (os.environ.get("MSG91_EMAIL_FROM") or "").strip()
EMAIL_FROM_NAME = (os.environ.get("MSG91_EMAIL_FROM_NAME") or "CrewingConnect").strip()
PUBLIC_APP_URL = (os.environ.get("PUBLIC_APP_URL") or "").strip().rstrip("/")
CRON_SECRET = os.environ.get("WEBHOOK_CRON_SECRET") or ""
MSG91_SMS_URL = "https://control.msg91.com/api/v5/flow"
MSG91_EMAIL_URL = "https://control.msg91.com/api/v5/email/send"
CHANNELS = ("sms", "email")
REMIND_AFTER = timedelta(days=7)
REMINDER_SMS_TEMPLATE = (os.environ.get("MSG91_AVAIL_REMINDER_SMS_TEMPLATE_ID") or "").strip()
REMINDER_EMAIL_TEMPLATE = (os.environ.get("MSG91_AVAIL_REMINDER_EMAIL_TEMPLATE_ID") or "").strip()
DEFAULT_POSTER = Path(__file__).parent / "assets" / "availability_poster.jpg"
# QR slot on the poster: centre x (of width), centre y (of height), QR size and white patch size (of width)
QR_CX, QR_CY, QR_SIZE, QR_CLEAR = 0.4978, 0.7433, 0.29, 0.31
LOCATIONS = ("On Board", "At Home")
_poster_cache: dict = {}
_tasks: set = set()


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _dt(s) -> Optional[datetime]:
    try:
        d = datetime.fromisoformat(s) if s else None
    except ValueError:
        return None
    if d and d.tzinfo is None:
        d = d.replace(tzinfo=timezone.utc)
    return d


def _sms_tpl(kind: str = "check") -> str:
    return REMINDER_SMS_TEMPLATE if kind == "reminder" else SMS_TEMPLATE


def _email_tpl(kind: str = "check") -> str:
    return REMINDER_EMAIL_TEMPLATE if kind == "reminder" else EMAIL_TEMPLATE


def sms_live(kind: str = "check") -> bool:
    return bool(MSG91_AUTH_KEY and _sms_tpl(kind))


def email_live(kind: str = "check") -> bool:
    return bool(MSG91_AUTH_KEY and _email_tpl(kind) and EMAIL_DOMAIN and EMAIL_FROM)


def first_name(name: str) -> str:
    return ((name or "").strip().split(" ") or [""])[0] or "there"


def _anchor(seeker: dict) -> Optional[datetime]:
    # Cycle start: registration date, or the last reminder date (reminders reset the 30-day cycle).
    return _dt(seeker.get("avail_anchor") or seeker.get("created_at"))


def cycles_elapsed(seeker: dict, at: datetime) -> int:
    created = _anchor(seeker) or at
    return max(0, int((at - created) / CYCLE))


def next_check(seeker: dict, at: datetime) -> Optional[str]:
    created = _anchor(seeker)
    if not created:
        return None
    return (created + (cycles_elapsed(seeker, at) + 1) * CYCLE).isoformat()


async def _base_url(request: Optional[Request] = None) -> str:
    if PUBLIC_APP_URL:
        return PUBLIC_APP_URL
    if request is not None:
        host = request.headers.get("x-forwarded-host") or request.headers.get("host")
        if host and not host.startswith(("localhost", "127.0.0.1", "0.0.0.0")):
            url = f"https://{host.split(',')[0].strip()}"
            await db.settings.update_one({"key": "avail_base_url"}, {"$set": {"value": url}}, upsert=True)
            return url
    rec = await db.settings.find_one({"key": "avail_base_url"}, {"_id": 0}) or {}
    return rec.get("value", "")


# ---------------- Queue ----------------
async def enqueue(seeker: dict, source: str, kind: str = "check") -> bool:
    if await db.avail_queue.find_one({"seeker_id": seeker["id"], "status": {"$in": ["pending", "sending"]}}):
        return False
    now = _now()
    # Reminders keep the same link (just extend it); new checks get a fresh link.
    token = (seeker.get("avail_token") if kind == "reminder" else None) or secrets.token_urlsafe(24)
    await db.seekers.update_one({"id": seeker["id"]}, {"$set": {
        "avail_token": token, "avail_token_expires_at": (now + CYCLE).isoformat()}})
    await db.avail_queue.insert_one({
        "id": str(uuid.uuid4()), "seeker_id": seeker["id"], "source": source, "kind": kind, "status": "pending",
        "attempts": 0, "next_attempt_at": now.isoformat(), "created_at": now.isoformat()})
    return True


async def enqueue_due() -> int:
    now, queued = _now(), 0
    q = {**ACTIVE_FILTER, "seed": {"$ne": True}, "mobile": {"$nin": ["", None]}}
    fields = {"_id": 0, "id": 1, "created_at": 1, "avail_cycle": 1, "avail_anchor": 1, "avail_token": 1,
              "avail_last_sent_at": 1, "avail_updated_at": 1, "avail_reminder_for": 1}
    async for s in db.seekers.find(q, fields):
        last = s.get("avail_last_sent_at")
        answered = (s.get("avail_updated_at") or "") > (last or "")
        if last and not answered and s.get("avail_reminder_for") != last and _dt(last) + REMIND_AFTER <= now:
            if await enqueue(s, "reminder", kind="reminder"):
                queued += 1
                await db.seekers.update_one({"id": s["id"]}, {"$set": {"avail_reminder_for": last}})
            continue
        c = cycles_elapsed(s, now)
        if "avail_cycle" not in s:
            await db.seekers.update_one({"id": s["id"]}, {"$set": {"avail_cycle": c}})
            continue
        if c > s["avail_cycle"]:
            await db.seekers.update_one({"id": s["id"]}, {"$set": {"avail_cycle": c}})
            queued += await enqueue(s, "auto")
    return queued


def _message(seeker: dict, link: str, kind: str = "check") -> str:
    if kind == "reminder":
        return (f"Hi {first_name(seeker.get('name'))}, just a gentle reminder from CrewingConnect — "
                f"tell us if you're on ship or on sofa in 1 click: {link} – Team CrewingConnect")
    return (f"Hi {first_name(seeker.get('name'))}, this is CrewingConnect. How are you doing today? "
            f"Update your availability in 1 click: {link} – Team CrewingConnect")


async def _msg91_post(url: str, payload: dict) -> dict:
    async with httpx.AsyncClient(timeout=httpx.Timeout(20, connect=10)) as c:
        r = await c.post(url, json=payload, headers={"authkey": MSG91_AUTH_KEY, "accept": "application/json",
                                                       "Content-Type": "application/json"})
    try:
        data = r.json()
    except ValueError:
        data = {"raw": r.text[:300]}
    data["_http"] = r.status_code
    return data


async def send_sms(seeker: dict, link: str, kind: str = "check") -> dict:
    if not sms_live(kind):
        logger.info(f"Availability SMS SIMULATED -> ***{(seeker.get('mobile') or '')[-4:]}")
        return {"mode": "simulated"}
    data = await _msg91_post(MSG91_SMS_URL, {"template_id": _sms_tpl(kind), "short_url": "0", "recipients": [{
        "mobiles": _msg91_mobile(seeker.get("mobile", "")), "first_name": first_name(seeker.get("name")), "link": link}]})
    if not (data["_http"] < 300 and str(data.get("type", "")).lower() == "success"):
        raise RuntimeError(f"SMS {data['_http']}: {str(data)[:250]}")
    return {"mode": "live", "request_id": str(data.get("message", ""))}


async def send_email(seeker: dict, link: str, poster: str, kind: str = "check") -> dict:
    if not email_live(kind):
        logger.info("Availability email SIMULATED")
        return {"mode": "simulated"}
    fn = first_name(seeker.get("name"))
    data = await _msg91_post(MSG91_EMAIL_URL, {
        "recipients": [{"to": [{"name": seeker.get("name") or fn, "email": seeker["email"]}],
                        "variables": {"first_name": fn, "poster_image_url": poster, "link": link}}],
        "from": {"name": EMAIL_FROM_NAME, "email": EMAIL_FROM}, "domain": EMAIL_DOMAIN, "template_id": _email_tpl(kind)})
    if not (data["_http"] < 300 and data.get("status") == "success" and not data.get("hasError", False)):
        raise RuntimeError(f"Email {data['_http']}: {str(data)[:250]}")
    return {"mode": "live", "request_id": (data.get("data") or {}).get("unique_id")}


async def send_check(seeker: dict, base: str, channels: dict, kind: str = "check") -> tuple:
    """Sends every channel not yet sent. Returns (updated channels, errors)."""
    token = seeker.get("avail_token")
    link = f"{base}/availability?token={token}"
    poster = f"{base}/api/availability/poster/{token}.jpg"
    channels, errors = dict(channels), []
    for ch in CHANNELS:
        if channels.get(ch) in ("sent", "skipped"):
            continue
        if ch == "email" and not (seeker.get("email") or "").strip():
            channels[ch] = "skipped"
            continue
        try:
            await (send_sms(seeker, link, kind) if ch == "sms" else send_email(seeker, link, poster, kind))
            channels[ch] = "sent"
        except Exception as e:
            channels[ch] = "failed"
            errors.append(str(e)[:300])
    return channels, errors, {"message": _message(seeker, link, kind), "poster_url": poster,
                              "mode": "live" if (sms_live(kind) and email_live(kind)) else "simulated"}


async def process_one(base: str) -> str:
    now = _now()
    gate = await db.settings.find_one({"key": "avail_last_send"}, {"_id": 0}) or {}
    last = _dt(gate.get("at"))
    if last and (now - last).total_seconds() < SEND_GAP:
        return "wait"
    item = await db.avail_queue.find_one_and_update(
        {"status": "pending", "next_attempt_at": {"$lte": now.isoformat()}},
        {"$set": {"status": "sending", "claimed_at": now.isoformat()}}, sort=[("next_attempt_at", 1)])
    if not item:
        return "empty"
    seeker = await db.seekers.find_one({"id": item["seeker_id"], **ACTIVE_FILTER}, {"_id": 0})
    if not seeker or not seeker.get("mobile"):
        await db.avail_queue.update_one({"id": item["id"]}, {"$set": {"status": "skipped"}})
        return "skipped"
    await db.settings.update_one({"key": "avail_last_send"}, {"$set": {"at": now.isoformat()}}, upsert=True)
    kind = item.get("kind", "check")
    channels, errors, info = await send_check(seeker, base, item.get("channels") or {}, kind)
    upd = {"channels": channels, **info}
    if not errors:
        upd.update({"status": "sent", "sent_at": now.isoformat()})
        if kind == "reminder":
            await db.seekers.update_one({"id": seeker["id"]}, {"$set": {
                "avail_anchor": now.isoformat(), "avail_cycle": 0,
                "avail_reminder_for": seeker.get("avail_last_sent_at"), "avail_reminded_at": now.isoformat()}})
        else:
            await db.seekers.update_one({"id": seeker["id"]}, {"$set": {"avail_last_sent_at": now.isoformat()}})
    else:
        attempts = item.get("attempts", 0) + 1
        logger.warning(f"Availability send failed (attempt {attempts}): {'; '.join(errors)}")
        upd.update({"attempts": attempts, "last_error": "; ".join(errors)[:300]})
        if attempts > MAX_RETRIES:
            upd["status"] = "failed"
        else:
            upd.update({"status": "pending", "next_attempt_at": (now + RETRY_DELAY).isoformat()})
    await db.avail_queue.update_one({"id": item["id"]}, {"$set": upd})
    return "sent"


async def run_queue(base: str):
    await db.settings.update_one({"key": "avail_runner"}, {"$setOnInsert": {"lease_until": ""}}, upsert=True)
    lease = await db.settings.find_one_and_update(
        {"key": "avail_runner", "lease_until": {"$lt": _now().isoformat()}},
        {"$set": {"lease_until": (_now() + timedelta(seconds=RUN_WINDOW + 60)).isoformat()}})
    if not lease:
        return
    try:
        stale = (_now() - timedelta(minutes=5)).isoformat()
        await db.avail_queue.update_many({"status": "sending", "claimed_at": {"$lt": stale}}, {"$set": {"status": "pending"}})
        await enqueue_due()
        start = time.monotonic()
        while time.monotonic() - start < RUN_WINDOW:
            r = await process_one(base)
            if r in ("sent", "skipped"):
                if time.monotonic() - start + SEND_GAP > RUN_WINDOW:
                    break
                await asyncio.sleep(SEND_GAP if r == "sent" else 1)
            elif r == "wait":
                gate = await db.settings.find_one({"key": "avail_last_send"}, {"_id": 0}) or {}
                left = SEND_GAP - (_now() - (_dt(gate.get("at")) or _now())).total_seconds()
                await asyncio.sleep(max(1, left + 1))
            else:
                horizon = (_now() + timedelta(seconds=RUN_WINDOW - (time.monotonic() - start))).isoformat()
                if not await db.avail_queue.find_one({"status": "pending", "next_attempt_at": {"$lte": horizon}}):
                    break
                await asyncio.sleep(30)
    except Exception as e:
        logger.error(f"Availability queue runner error: {e}")
    finally:
        await db.settings.update_one({"key": "avail_runner"}, {"$set": {"lease_until": ""}})


def _kick(base: str):
    t = asyncio.create_task(run_queue(base))
    _tasks.add(t)
    t.add_done_callback(_tasks.discard)


@router.post("/cron/availability")
async def cron_availability(request: Request, authorization: Optional[str] = Header(None),
                            x_webhook_id: Optional[str] = Header(None)):
    # Cron endpoints must ack 2xx immediately; enqueue/background the actual work.
    token = (authorization or "")[7:] if (authorization or "").startswith("Bearer ") else ""
    if not CRON_SECRET or not token or not hmac.compare_digest(token, CRON_SECRET):
        raise HTTPException(status_code=401, detail="Unauthorized")
    try:
        body = await request.json()
    except Exception:
        body = {}
    if not isinstance(body, dict):
        raise HTTPException(status_code=400, detail="Invalid body")
    run_id = x_webhook_id or body.get("run_id") or str(uuid.uuid4())
    if await db.cron_runs.find_one({"run_id": run_id}):
        return {"ok": True, "duplicate": True}
    await db.cron_runs.insert_one({"run_id": run_id, "job": "availability", "at": _now().isoformat()})
    _kick(await _base_url(request))
    return {"ok": True}


# ---------------- Poster ----------------
async def _poster_base() -> bytes:
    rec = await db.settings.find_one({"key": "avail_poster"}, {"_id": 0}) or {}
    path = rec.get("path")
    key = path or "default"
    if key not in _poster_cache:
        if path:
            data, _ = await asyncio.to_thread(get_object, path)
        else:
            data = DEFAULT_POSTER.read_bytes()
        _poster_cache.clear()
        _poster_cache[key] = data
    return _poster_cache[key]


def _render_poster(base: bytes, link: str) -> bytes:
    im = Image.open(io.BytesIO(base)).convert("RGB")
    w, h = im.size
    cx, cy = int(QR_CX * w), int(QR_CY * h)
    clear, size = int(QR_CLEAR * w), int(QR_SIZE * w)
    ImageDraw.Draw(im).rectangle([cx - clear // 2, cy - clear // 2, cx + clear // 2, cy + clear // 2], fill="white")
    qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, border=1, box_size=10)
    qr.add_data(link)
    qr.make(fit=True)
    q = qr.make_image(fill_color=(10, 47, 110), back_color="white").convert("RGB").resize((size, size), Image.NEAREST)
    im.paste(q, (cx - size // 2, cy - size // 2))
    out = io.BytesIO()
    im.save(out, "JPEG", quality=85)
    return out.getvalue()


@router.get("/availability/poster/{token}.jpg")
async def personal_poster(token: str, request: Request):
    seeker = await db.seekers.find_one({"avail_token": token}, {"_id": 0, "id": 1})
    if not seeker:
        raise HTTPException(status_code=404, detail="Not found")
    link = f"{await _base_url(request)}/availability?token={token}"
    data = await asyncio.to_thread(_render_poster, await _poster_base(), link)
    return Response(content=data, media_type="image/jpeg", headers={"Cache-Control": "public, max-age=3600"})


# ---------------- Public form (no login) ----------------
class AvailabilityIn(BaseModel):
    token: str
    location: str
    join: str  # "Immediately" | "Custom Date"
    date: Optional[str] = ""  # DD/MM/YYYY


async def _seeker_by_token(token: str) -> dict:
    s = await db.seekers.find_one({"avail_token": token, **ACTIVE_FILTER}, {"_id": 0}) if token else None
    if not s:
        raise HTTPException(status_code=404, detail="This link is not valid. Please use the latest link sent to you.")
    exp = _dt(s.get("avail_token_expires_at"))
    if not exp or exp < _now():
        raise HTTPException(status_code=410, detail="This link has expired. A new one will be sent with your next check.")
    return s


@router.get("/availability/form")
async def availability_form(token: str = Query("")):
    s = await _seeker_by_token(token)
    return {"name": s.get("name", ""), "first_name": first_name(s.get("name")), "rank": s.get("rank", ""),
            "location": s.get("avail_location", ""), "join": s.get("avail_join", "")}


@router.post("/availability/form")
async def availability_submit(body: AvailabilityIn):
    s = await _seeker_by_token(body.token)
    if body.location not in LOCATIONS:
        raise HTTPException(status_code=400, detail="Please choose On Board or At Home")
    if body.join == "Immediately":
        join = "Immediately"
    elif body.join == "Custom Date" and _parse_dmy(body.date or ""):
        join = body.date.strip()
    else:
        raise HTTPException(status_code=400, detail="Please choose Immediately or pick a date")
    now = _now().isoformat()
    await db.seekers.update_one({"id": s["id"]}, {"$set": {
        "avail_location": body.location, "avail_join": join, "avail_updated_at": now,
        "availability": "Immediate" if join == "Immediately" else join}})
    if s.get("user_id") and s.get("user_id") != "seed":
        await db.users.update_one({"id": s["user_id"]}, {"$set": {
            "current_status": "Onboard" if body.location == "On Board" else "On Leave",
            "available_from": "" if join == "Immediately" else join}})
    return {"ok": True}


# ---------------- Admin ----------------
class RequestIn(BaseModel):
    seeker_ids: List[str]


@router.get("/admin/availability")
async def admin_availability(request: Request, status: str = Query(""), rank: str = Query(""),
                             admin=Depends(require_admin)):
    await _base_url(request)
    now = _now()
    seekers = await db.seekers.find(ACTIVE_FILTER, {"_id": 0}).sort("created_at", -1).to_list(5000)
    latest = {}
    async for it in db.avail_queue.find({}, {"_id": 0}).sort("created_at", -1).limit(10000):
        latest.setdefault(it["seeker_id"], it)
    rows = []
    for s in seekers:
        st = s.get("avail_location") or "No response"
        if (status and st != status) or (rank and s.get("rank") != rank):
            continue
        q = latest.get(s["id"]) or {}
        rows.append({"id": s["id"], "name": s.get("name", ""), "rank": s.get("rank", ""), "status": st,
                     "join": s.get("avail_join", ""), "last_updated": s.get("avail_updated_at"),
                     "next_check": next_check(s, now), "last_sent": s.get("avail_last_sent_at"),
                     "queue_status": q.get("status", ""), "seed": bool(s.get("seed"))})
    poster = await db.settings.find_one({"key": "avail_poster"}, {"_id": 0}) or {}
    return {"rows": rows, "ranks": sorted({s.get("rank") for s in seekers if s.get("rank")}),
            "mode": "live" if (sms_live() and email_live()) else "simulated",
            "pending": await db.avail_queue.count_documents({"status": {"$in": ["pending", "sending"]}}),
            "poster": {"custom": bool(poster.get("path")), "uploaded_at": poster.get("uploaded_at"),
                       "filename": poster.get("filename")}}


@router.post("/admin/availability/request")
async def admin_request(body: RequestIn, request: Request, admin=Depends(require_admin)):
    if not body.seeker_ids:
        raise HTTPException(status_code=400, detail="Select at least one crew member")
    queued = 0
    for sid in body.seeker_ids[:2000]:
        s = await db.seekers.find_one({"id": sid, **ACTIVE_FILTER}, {"_id": 0, "id": 1})
        if s:
            queued += await enqueue(s, "manual")
    _kick(await _base_url(request))
    return {"queued": queued, "skipped": len(body.seeker_ids) - queued}


@router.get("/admin/availability/poster")
async def admin_poster(request: Request, sample: bool = Query(False), admin=Depends(require_admin)):
    base = await _poster_base()
    if sample:
        base = await asyncio.to_thread(_render_poster, base, f"{await _base_url(request)}/availability?token=sample")
    return Response(content=base, media_type="image/jpeg", headers={"Cache-Control": "no-store"})


@router.post("/admin/availability/poster")
async def admin_upload_poster(file: UploadFile = File(...), admin=Depends(require_admin)):
    data = await file.read()
    if len(data) > 8 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image must be under 8 MB")
    try:
        im = Image.open(io.BytesIO(data)).convert("RGB")
    except Exception:
        raise HTTPException(status_code=400, detail="Please upload a JPG, PNG or WEBP image")
    out = io.BytesIO()
    im.save(out, "JPEG", quality=88)
    path = f"{APP_NAME}/availability/poster-{uuid.uuid4().hex}.jpg"
    res = await asyncio.to_thread(put_object, path, out.getvalue(), "image/jpeg")
    now = _now().isoformat()
    await db.settings.update_one({"key": "avail_poster"}, {"$set": {
        "path": res.get("path", path), "filename": file.filename, "uploaded_at": now}}, upsert=True)
    _poster_cache.clear()
    return {"ok": True, "uploaded_at": now, "filename": file.filename}
