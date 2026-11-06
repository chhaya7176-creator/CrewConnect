# MSG91 Widget OTP flow - backend contract tests (no real OTP sent)
import os
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL').rstrip('/')
MOBILE = "9322225926"


def test_config_widget_mode():
    d = requests.get(f"{BASE_URL}/api/config").json()
    assert d["otp_mode"] == "msg91_widget"
    assert isinstance(d["msg91_widget_id"], str) and len(d["msg91_widget_id"]) > 0


def test_request_otp_rejected_in_widget_mode():
    r = requests.post(f"{BASE_URL}/api/auth/request-otp", json={"mobile": MOBILE})
    assert r.status_code == 400
    assert "widget" in r.json()["detail"].lower()


def test_verify_invalid_token():
    r = requests.post(f"{BASE_URL}/api/auth/verify-otp", json={"mobile": MOBILE, "access_token": "invalid-token"})
    assert r.status_code == 400
    assert r.json()["detail"].startswith("OTP verification failed")


def test_verify_no_token():
    r = requests.post(f"{BASE_URL}/api/auth/verify-otp", json={"mobile": MOBILE})
    assert r.status_code == 400
