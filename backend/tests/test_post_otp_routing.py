# Post-OTP routing: /api/auth/verify-otp has_profile flag + role preservation.
# Runs against a TEMP backend started with OTP_TEST_MODE=true (env OTP_TEST_BASE, e.g. http://127.0.0.1:8737)
import os
import random
import pytest
import requests
from pymongo import MongoClient

BASE = os.environ.get("OTP_TEST_BASE")
if not BASE:
    pytest.skip("OTP_TEST_BASE not set (needs temp OTP_TEST_MODE server)", allow_module_level=True)

mongo = MongoClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
SEEKER_MOBILE = "+919000000001"  # existing seeker profile, role=seeker
PROVIDER_MOBILE = "+918080046051"  # existing provider profile, role=provider
created = []


def verify(mobile, role=None, otp="123456"):
    body = {"mobile": mobile, "otp": otp}
    if role:
        body["role"] = role
    return requests.post(f"{BASE}/api/auth/verify-otp", json=body, timeout=20)


@pytest.fixture(scope="module", autouse=True)
def cleanup():
    yield
    for uid in created:
        mongo.users.delete_one({"id": uid})


def test_existing_seeker_has_profile_and_role_kept():
    before = mongo.users.find_one({"mobile": SEEKER_MOBILE}, {"_id": 0})
    r = verify(SEEKER_MOBILE, role="provider")
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["has_profile"] is True
    assert d["user"]["role"] == before["role"] == "seeker"
    assert isinstance(d["token"], str) and d["token"]
    after = mongo.users.find_one({"mobile": SEEKER_MOBILE}, {"_id": 0})
    assert after["role"] == "seeker"


def test_existing_seeker_without_country_code():
    r = verify("9000000001", role="provider")
    assert r.status_code == 200
    assert r.json()["has_profile"] is True
    assert r.json()["user"]["role"] == "seeker"


def test_existing_provider_has_profile_role_kept():
    r = verify(PROVIDER_MOBILE, role="seeker")
    assert r.status_code == 200
    d = r.json()
    assert d["has_profile"] is True
    assert d["user"]["role"] == "provider"
    assert mongo.users.find_one({"mobile": PROVIDER_MOBILE})["role"] == "provider"


def test_new_mobile_no_profile_role_set():
    mob = f"+9170{random.randint(10000000, 99999999)}"
    r = verify(mob, role="seeker")
    assert r.status_code == 200
    d = r.json()
    created.append(d["user"]["id"])
    assert d["has_profile"] is False
    assert d["user"]["role"] == "seeker"
    assert mongo.users.find_one({"id": d["user"]["id"]})["role"] == "seeker"
    # second login still no profile; role switch allowed when no profile
    r2 = verify(mob, role="provider")
    assert r2.json()["has_profile"] is False
    assert r2.json()["user"]["role"] == "provider"


def test_wrong_otp_rejected():
    r = verify(SEEKER_MOBILE, otp="000000")
    assert r.status_code == 400
