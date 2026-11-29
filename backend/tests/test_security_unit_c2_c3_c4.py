# Unit-level checks: C3 _verify_msg91_access_token digit matching, C2 _is_preview prod gate,
# C4 successful login clears otp_attempts + deletes OTP (single use). Imports server in-process.
import asyncio
import os
import random
import subprocess
import sys
import uuid

import pytest

_pid = subprocess.run(["pgrep", "-f", "uvicorn server:app"], capture_output=True, text=True).stdout.split()[0]
for kv in open(f"/proc/{_pid}/environ", "rb").read().decode(errors="ignore").split("\0"):
    if "=" in kv:
        k, v = kv.split("=", 1)
        if k.startswith(("APP_ENV", "MSG91", "OTP_TEST", "RAZORPAY")):
            os.environ[k] = v
sys.path.insert(0, "/app/backend")
import server  # noqa: E402


class FakeResp:
    def __init__(self, data):
        import json
        self.status_code = 200
        self.text = json.dumps(data)
        self.content = self.text.encode()
        self._d = data

    def json(self):
        return self._d


def _patch(monkeypatch, data):
    class C:
        def __init__(self, *a, **k): pass
        async def __aenter__(self): return self
        async def __aexit__(self, *a): return False
        async def post(self, *a, **k): return FakeResp(data)
    monkeypatch.setattr(server.httpx, "AsyncClient", C)


@pytest.mark.parametrize("message,mobile,expected", [
    ("919876543210", "9876543210", True),
    ("919876543210", "+91 98765 43210", True),
    ("919876543211", "9876543210", False),   # different number
    ("98765", "9876543210", False),          # fewer than 10 digits
    ("", "9876543210", False),
    ("9876543210", "9876543210", False),     # missing country code -> mismatch vs 91XXXXXXXXXX
])
def test_c3_msg91_digit_match(monkeypatch, message, mobile, expected):
    _patch(monkeypatch, {"type": "success", "message": message})
    assert asyncio.run(server._verify_msg91_access_token(mobile, "tok")) is expected


def test_c3_msg91_error_type_and_no_token(monkeypatch):
    _patch(monkeypatch, {"type": "error", "message": "919876543210"})
    assert asyncio.run(server._verify_msg91_access_token("9876543210", "tok")) is False
    assert asyncio.run(server._verify_msg91_access_token("9876543210", None)) is False


class Req:
    def __init__(self, host, fwd):
        self.headers = {"host": host, "x-forwarded-host": fwd}


def test_c2_is_preview_gate(monkeypatch):
    r = Req("x.cluster-1.preview.emergentcf.cloud", "x.preview.emergentagent.com")
    monkeypatch.setattr(server, "IS_PRODUCTION", True)
    assert server._is_preview(r) is False
    monkeypatch.setattr(server, "IS_PRODUCTION", False)
    assert server._is_preview(r) is True
    assert server._is_preview(Req("localhost", "")) is False
    assert server._is_preview(Req("x.preview.emergentcf.cloud", "evil.com")) is False


def test_c4_success_clears_attempts_and_single_use(monkeypatch):
    async def run():
        from motor.motor_asyncio import AsyncIOMotorClient
        server.db = AsyncIOMotorClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
        db = server.db
        m = "7" + "".join(random.choice("0123456789") for _ in range(9))
        ok = {"v": False}

        async def fake_verify(mobile, token):
            return ok["v"]
        monkeypatch.setattr(server, "_verify_msg91_access_token", fake_verify)
        monkeypatch.setattr(server, "IS_PRODUCTION", True)
        monkeypatch.setattr(server, "OTP_TEST_MODE", False)
        monkeypatch.setattr(server, "msg91_enabled", lambda: True)
        req = Req("localhost", "")
        await db.otps.insert_one({"mobile_key": m, "otp": "x"})
        uid = None
        try:
            for _ in range(2):
                with pytest.raises(server.HTTPException) as e:
                    await server.verify_otp(server.OTPVerify(mobile=m, access_token="bad"), req)
                assert e.value.status_code == 400
            assert (await db.otp_attempts.find_one({"mobile_key": m}))["count"] == 2
            ok["v"] = True
            res = await server.verify_otp(server.OTPVerify(mobile=m, access_token="good"), req)
            uid = res["user"]["id"]
            assert res["token"]
            assert await db.otp_attempts.find_one({"mobile_key": m}) is None
            assert await db.otps.find_one({"mobile_key": m}) is None
        finally:
            for c in ("otp_attempts", "otps", "otp_requests"):
                await db[c].delete_many({"mobile_key": m})
            if uid:
                await db.users.delete_one({"id": uid})
    asyncio.run(run())
