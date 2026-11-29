# Security fixes C1-C4 + CV_PROCESSED log + regression (CrewingConnect, Nov 2026)
# NOTE: the preview backend process runs with APP_ENV=production + real MSG91 widget + Razorpay TEST keys
# (injected via pod env, not backend/.env). So OTP login cannot be done over HTTP without a real SMS;
# tests mint JWTs (same as /app/memory/make_admin_token.py) for TEST_ users inserted by id.
import hashlib
import hmac
import io
import os
import random
import re
import subprocess
import time
import uuid
from datetime import datetime, timedelta, timezone

import jwt
import pytest
import requests
from pymongo import MongoClient


def _env(path, key):
    for line in open(path):
        if line.startswith(key + "="):
            return line.split("=", 1)[1].strip().strip('"')
    return None


def _proc_env():
    pid = subprocess.run(["pgrep", "-f", "uvicorn server:app"], capture_output=True, text=True).stdout.split()[0]
    raw = open(f"/proc/{pid}/environ", "rb").read().decode(errors="ignore").split("\0")
    return dict(x.split("=", 1) for x in raw if "=" in x)


PENV = _proc_env()
BASE_URL = (os.environ.get("REACT_APP_BACKEND_URL") or _env("/app/frontend/.env", "REACT_APP_BACKEND_URL")).rstrip("/")
LOCAL = "http://localhost:8001"
db = MongoClient(_env("/app/backend/.env", "MONGO_URL"))[_env("/app/backend/.env", "DB_NAME")]
JWT_SECRET = _env("/app/backend/.env", "JWT_SECRET")
IS_PROD = PENV.get("APP_ENV", "").lower() in ("production", "prod")
RZP_SECRET = PENV.get("RAZORPAY_KEY_SECRET")

CREATED_USERS = []
USED_KEYS = []


def fresh_mobile():
    m = "7" + "".join(random.choice("0123456789") for _ in range(9))
    USED_KEYS.append(m)
    return m


def make_user(mobile=None, role=None):
    mobile = mobile or fresh_mobile()
    u = {"id": "TEST_" + str(uuid.uuid4()), "mobile": mobile, "mobile_key": mobile[-10:],
         "created_at": datetime.now(timezone.utc).isoformat()}
    if role:
        u["role"] = role
    db.users.insert_one(dict(u))
    CREATED_USERS.append(u["id"])
    tok = jwt.encode({"user_id": u["id"], "mobile": mobile, "exp": datetime.now(timezone.utc) + timedelta(hours=2)},
                     JWT_SECRET, algorithm="HS256")
    return tok, u


def H(tok):
    return {"Authorization": f"Bearer {tok}"}


@pytest.fixture(scope="module", autouse=True)
def cleanup():
    yield
    ids = list(set(CREATED_USERS))
    if ids:
        seekers = [s["id"] for s in db.seekers.find({"user_id": {"$in": ids}}, {"id": 1})]
        for col in ("payments", "unlocks", "providers", "documents", "parsed_cvs", "invoices"):
            db[col].delete_many({"user_id": {"$in": ids}})
        if seekers:
            db.unlocks.delete_many({"seeker_id": {"$in": seekers}})
        db.seekers.delete_many({"user_id": {"$in": ids}})
        db.users.delete_many({"id": {"$in": ids}})
    if USED_KEYS:
        for col in ("otp_requests", "otp_attempts", "otps"):
            db[col].delete_many({"mobile_key": {"$in": USED_KEYS}})


@pytest.fixture(scope="module")
def cfg():
    return requests.get(f"{BASE_URL}/api/config", timeout=30).json()


@pytest.fixture(scope="module")
def seeker(cfg):
    tok, user = make_user(role="seeker")
    body = {"rank": cfg["ranks"][0], "vessel_type": cfg["vessel_types"][0], "sea_time": cfg["sea_time"][0],
            "coc": cfg["coc_seeker"][0], "us_visa": cfg["us_visa_seeker"][0], "mobile": user["mobile"],
            "consent": True, "name": "TEST_Seeker", "email": "test_seeker@example.com", "availability": "Immediate"}
    r = requests.post(f"{BASE_URL}/api/seeker/profile", json=body, headers=H(tok), timeout=30)
    assert r.status_code == 200, r.text
    return {"token": tok, "user": user, "seeker": r.json()}


@pytest.fixture(scope="module")
def company(cfg):
    tok, user = make_user(role="provider")
    body = {"rank": cfg["ranks"][0], "vessel_type": cfg["vessel_types"][0], "sea_time": cfg["sea_time"][0],
            "coc": [cfg["coc_provider"][0]], "us_visa": cfg["us_visa_provider"][0], "mobile": user["mobile"],
            "consent": True, "company_name": "TEST_Co", "email": "test_co@example.com", "availability": "Immediate"}
    r = requests.post(f"{BASE_URL}/api/provider/requirement", json=body, headers=H(tok), timeout=30)
    assert r.status_code == 200, r.text
    return {"token": tok, "user": user}


def _sig(order_id, pay_id):
    return hmac.new(RZP_SECRET.encode(), f"{order_id}|{pay_id}".encode(), hashlib.sha256).hexdigest()


def _verify(tok, order_id, purpose, seeker_id=None, valid_sig=True):
    pay_id = "pay_TEST" + uuid.uuid4().hex[:10]
    body = {"order_id": order_id, "purpose": purpose, "seeker_id": seeker_id, "razorpay_payment_id": pay_id,
            "razorpay_signature": _sig(order_id, pay_id) if (valid_sig and RZP_SECRET) else "deadbeef"}
    return requests.post(f"{BASE_URL}/api/pay/verify", json=body, headers=H(tok), timeout=30)


# ---- C1 payments ----
class TestC1Payments:
    def test_tampered_purpose_does_not_grant_subscription_and_replay(self, seeker, company):
        sid = seeker["seeker"]["id"]
        o = requests.post(f"{BASE_URL}/api/pay/create-order", json={"purpose": "cv_unlock", "seeker_id": sid},
                          headers=H(company["token"]), timeout=60)
        assert o.status_code == 200, o.text
        od = o.json()
        print("create-order mock:", od["mock"], "order:", od["order_id"][:12])
        assert od["mock"] is (not bool(RZP_SECRET))
        # invalid signature rejected, order remains unused
        bad = _verify(company["token"], od["order_id"], "cv_unlock", sid, valid_sig=False)
        if RZP_SECRET:
            assert bad.status_code == 400 and bad.json()["detail"] == "Payment verification failed"
            assert db.payments.find_one({"order_id": od["order_id"]})["status"] == "created"
        v = _verify(company["token"], od["order_id"], "subscription", "bogus-seeker")
        assert v.status_code == 200, v.text
        vd = v.json()
        assert vd["purpose"] == "cv_unlock" and vd["cv"]["id"] == sid
        st = requests.get(f"{BASE_URL}/api/company/status", headers=H(company["token"]), timeout=30).json()
        assert st["subscribed"] is False
        assert not db.users.find_one({"id": company["user"]["id"]}).get("subscribed")
        assert db.unlocks.find_one({"user_id": company["user"]["id"], "seeker_id": sid})
        r2 = _verify(company["token"], od["order_id"], "cv_unlock", sid)
        assert r2.status_code == 400 and "already been used" in r2.json()["detail"]

    def test_other_users_order_404(self, seeker, company):
        o = requests.post(f"{BASE_URL}/api/pay/create-order", json={"purpose": "subscription"},
                          headers=H(company["token"]), timeout=60).json()
        v = _verify(seeker["token"], o["order_id"], "subscription")
        assert v.status_code == 404
        assert db.payments.find_one({"order_id": o["order_id"]})["status"] == "created"

    def test_unknown_order_and_invalid_purpose(self, company):
        assert _verify(company["token"], "order_TESTnope", "subscription").status_code == 404
        o = requests.post(f"{BASE_URL}/api/pay/create-order", json={"purpose": "free_stuff"},
                          headers=H(company["token"]), timeout=30)
        assert o.status_code == 400

    def test_subscription_order_grants_subscription(self, company):
        o = requests.post(f"{BASE_URL}/api/pay/create-order", json={"purpose": "subscription"},
                          headers=H(company["token"]), timeout=60).json()
        v = _verify(company["token"], o["order_id"], "cv_unlock")
        assert v.status_code == 200, v.text
        assert v.json()["purpose"] == "subscription"
        st = requests.get(f"{BASE_URL}/api/company/status", headers=H(company["token"]), timeout=30).json()
        assert st["subscribed"] is True


# ---- C2 preview OTP shortcut (preview pod has APP_ENV=production, so shortcut must be OFF) ----
class TestC2PreviewOTP:
    def test_preview_url_any_otp(self):
        m = fresh_mobile()
        v = requests.post(f"{BASE_URL}/api/auth/verify-otp", json={"mobile": m, "otp": "123456"}, timeout=30)
        print("preview verify-otp any code:", v.status_code, v.text[:120])
        if IS_PROD:
            assert v.status_code == 400  # production gate wins over preview host
        else:
            assert v.status_code == 200


# ---- C4 request + verify limits ----
class TestC4Limits:
    def test_request_limit_6th_is_429(self):
        m = fresh_mobile()
        codes = [requests.post(f"{BASE_URL}/api/auth/request-otp", json={"mobile": m}, timeout=30).status_code
                 for _ in range(5)]
        assert all(c in (200, 400) for c in codes), codes
        r6 = requests.post(f"{BASE_URL}/api/auth/request-otp", json={"mobile": "+91 " + m}, timeout=30)
        assert r6.status_code == 429 and "Too many OTP requests" in r6.json()["detail"]

    def test_old_requests_do_not_count(self):
        m = fresh_mobile()
        old = (datetime.now(timezone.utc) - timedelta(minutes=11)).isoformat()
        db.otp_requests.insert_many([{"mobile_key": m, "at": old} for _ in range(5)])
        r = requests.post(f"{BASE_URL}/api/auth/request-otp", json={"mobile": m}, timeout=30)
        assert r.status_code in (200, 400), r.text

    def test_verify_attempt_limit(self):
        m = fresh_mobile()
        db.otps.insert_one({"mobile_key": m, "mobile": m, "otp": "TEST_x", "created_at": "x"})
        for i in range(5):
            r = requests.post(f"{BASE_URL}/api/auth/verify-otp", json={"mobile": m, "otp": "999999"}, timeout=30)
            assert r.status_code == 400, (i, r.text)
        assert db.otp_attempts.find_one({"mobile_key": m})["count"] == 5
        assert db.otps.find_one({"mobile_key": m}) is None
        r6 = requests.post(f"{BASE_URL}/api/auth/verify-otp", json={"mobile": m, "otp": "999999"}, timeout=30)
        assert r6.status_code == 429 and "Too many wrong attempts" in r6.json()["detail"]

    def test_inserted_attempts_and_old_reset(self):
        m = fresh_mobile()
        db.otp_attempts.insert_one({"mobile_key": m, "count": 5, "first_at": datetime.now(timezone.utc).isoformat()})
        assert requests.post(f"{BASE_URL}/api/auth/verify-otp", json={"mobile": m, "otp": "1"}, timeout=30).status_code == 429
        m2 = fresh_mobile()
        db.otp_attempts.insert_one({"mobile_key": m2, "count": 5,
                                    "first_at": (datetime.now(timezone.utc) - timedelta(minutes=11)).isoformat()})
        r2 = requests.post(f"{BASE_URL}/api/auth/verify-otp", json={"mobile": m2, "otp": "1"}, timeout=30)
        assert r2.status_code == 400  # not 429: stale record reset, then normal failure
        assert db.otp_attempts.find_one({"mobile_key": m2})["count"] == 1

    def test_new_otp_request_resets_attempts(self):
        m = fresh_mobile()
        db.otp_attempts.insert_one({"mobile_key": m, "count": 5, "first_at": datetime.now(timezone.utc).isoformat()})
        requests.post(f"{BASE_URL}/api/auth/request-otp", json={"mobile": m}, timeout=30)
        assert db.otp_attempts.find_one({"mobile_key": m}) is None


# ---- CV_PROCESSED log ----
def _pdf_bytes():
    from reportlab.pdfgen import canvas
    buf = io.BytesIO()
    c = canvas.Canvas(buf)
    y = 800
    for line in ["CURRICULUM VITAE", "Name: TEST_John Mariner", "Rank: Chief Officer", "Nationality: Indian",
                 "Email: test_john@example.com", "Mobile: 7000000001", "Vessel: Oil Tanker 2019-2023",
                 "COC: Chief Mate FG", "US Visa: C1/D valid till 2028"]:
        c.drawString(72, y, line)
        y -= 20
    c.save()
    return buf.getvalue()


def _log_tail():
    out = ""
    for f in ("/var/log/supervisor/backend.err.log", "/var/log/supervisor/backend.out.log"):
        if os.path.exists(f):
            out += subprocess.run(["tail", "-n", "400", f], capture_output=True, text=True).stdout
    return out


class TestCVLog:
    def test_cv_parse_logs_success_and_unreadable(self):
        tok, user = make_user(role="seeker")
        up = requests.post(f"{BASE_URL}/api/documents", headers=H(tok),
                           files={"file": ("TEST_cv.pdf", _pdf_bytes(), "application/pdf")}, timeout=60)
        assert up.status_code == 200, up.text
        # via localhost: AI parse can exceed the ~60s preview ingress timeout (seen 502 at ~114s)
        t0 = time.time()
        p = requests.post(f"{LOCAL}/api/cv/parse", json={"document_id": up.json()["id"]}, headers=H(tok), timeout=240)
        print("cv/parse seconds:", round(time.time() - t0, 1))
        assert p.status_code == 200, p.text
        time.sleep(1)
        mt = re.search(rf"CV_PROCESSED timestamp=\S+ seafarer_id={re.escape(user['id'])} model=(.+?) status=success",
                       _log_tail())
        assert mt, "CV_PROCESSED success line missing"
        print("MODEL LOGGED:", mt.group(1))
        assert mt.group(1) in ("Gemini (gemini-3.8-flash)", "Emergent fallback (gpt-5.4)")
        bad = requests.post(f"{BASE_URL}/api/documents", headers=H(tok),
                            files={"file": ("TEST_bad.pdf", b"\x00\x01garbage-not-a-pdf", "application/pdf")}, timeout=60)
        assert bad.status_code == 200, bad.text
        p2 = requests.post(f"{BASE_URL}/api/cv/parse", json={"document_id": bad.json()["id"]}, headers=H(tok), timeout=60)
        assert p2.status_code == 400
        time.sleep(1)
        assert re.search(rf"CV_PROCESSED .*seafarer_id={re.escape(user['id'])} .*status=failed \(unreadable file\)",
                         _log_tail())


# ---- Regression ----
class TestRegression:
    def test_me_matches_browse(self, company, seeker):
        me = requests.get(f"{BASE_URL}/api/auth/me", headers=H(company["token"]), timeout=30)
        assert me.status_code == 200 and me.json()["id"] == company["user"]["id"]
        assert requests.get(f"{BASE_URL}/api/auth/me", timeout=30).status_code in (401, 403)
        m = requests.get(f"{BASE_URL}/api/matches", headers=H(company["token"]), timeout=30)
        assert m.status_code == 200, m.text
        b = requests.get(f"{BASE_URL}/api/browse", headers=H(company["token"]), timeout=30)
        assert b.status_code == 200, b.text
        ms = requests.get(f"{BASE_URL}/api/matches", headers=H(seeker["token"]), timeout=30)
        assert ms.status_code == 200, ms.text
