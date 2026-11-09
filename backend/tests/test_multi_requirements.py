# Multi-requirement bulk submission (company) + removal of availability_priority
import os
import uuid
from datetime import datetime, timezone, timedelta
import jwt
import pytest
import requests
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv("/app/backend/.env")
load_dotenv("/app/frontend/.env")
BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
mongo = MongoClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]

UID = "TEST_" + str(uuid.uuid4())
MOBILE = "+917000022201"


@pytest.fixture(scope="module", autouse=True)
def user():
    mongo.users.insert_one({"id": UID, "mobile": MOBILE, "mobile_key": MOBILE[-10:], "role": "provider",
                            "created_at": datetime.now(timezone.utc).isoformat()})
    yield
    mongo.providers.delete_many({"user_id": UID})
    mongo.users.delete_one({"id": UID})


def hdr():
    t = jwt.encode({"user_id": UID, "mobile": MOBILE, "exp": datetime.now(timezone.utc) + timedelta(hours=1)},
                   os.environ["JWT_SECRET"], algorithm="HS256")
    return {"Authorization": f"Bearer {t}"}


def common(**kw):
    d = {"sea_time": "9–18 months", "sea_time_priority": "Preferred", "coc": ["India", "UK"], "us_visa": "Must Have",
         "mobile": MOBILE, "consent": True, "company_name": "TEST_Co", "email": "test_co@example.com",
         "is_rpsl": False, "rpsl_number": ""}
    d.update(kw)
    return d


# Bulk: empty list -> 400
def test_bulk_empty_400():
    r = requests.post(f"{BASE_URL}/api/provider/requirements/bulk", json=common(requirements=[]), headers=hdr())
    assert r.status_code == 400, r.text


# Bulk: all rows incomplete -> 400
def test_bulk_incomplete_400():
    r = requests.post(f"{BASE_URL}/api/provider/requirements/bulk",
                      json=common(requirements=[{"rank": "", "vessel_type": "Bulk Carriers (Bulkers)", "availability": "Immediate", "sea_time": "9–18 months", "coc": ["India"], "us_visa": "Must Have"}]),
                      headers=hdr())
    assert r.status_code == 400, r.text


# Bulk: unauthenticated -> 401/403
def test_bulk_unauth():
    r = requests.post(f"{BASE_URL}/api/provider/requirements/bulk", json=common(requirements=[]))
    assert r.status_code in (401, 403)


# Bulk: 3 rows -> 3 separate docs, shared fields, no availability_priority
def test_bulk_three_rows_persisted():
    rows = [{"rank": "Master (Captain)", "vessel_type": "Bulk Carriers (Bulkers)", "availability": "Immediate"},
            {"rank": "Chief Officer", "vessel_type": "Product Tankers", "availability": "15/03/2026"},
            {"rank": "Second Engineer", "vessel_type": "Dredgers", "availability": "Immediate"}]
    # per-row experience fields (moved from shared chat answers into each row)
    for x in rows:
        x.update({"sea_time": "9–18 months", "sea_time_priority": "Preferred", "coc": ["India", "UK"], "us_visa": "Must Have"})
    r = requests.post(f"{BASE_URL}/api/provider/requirements/bulk", json=common(requirements=rows, availability_priority="Mandatory"), headers=hdr())
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["count"] == 3 and len(d["created"]) == 3 and isinstance(d["referral_code"], str)
    docs = list(mongo.providers.find({"user_id": UID}, {"_id": 0}))
    assert len(docs) == 3
    ids = {x["id"] for x in docs}
    assert len(ids) == 3
    by_rank = {x["rank"]: x for x in docs}
    for row in rows:
        doc = by_rank[row["rank"]]
        assert doc["vessel_type"] == row["vessel_type"]
        assert doc["availability"] == row["availability"]
        assert doc["sea_time"] == "9–18 months" and doc["sea_time_priority"] == "Preferred"
        assert doc["coc"] == ["India", "UK"] and doc["us_visa"] == "Must Have"
        assert doc["company_name"] == "TEST_Co" and doc["email"] == "test_co@example.com"
        assert row["rank"] in doc["summary"] and row["availability"] in doc["summary"]
        assert "availability_priority" not in doc


# No providers doc in DB carries availability_priority (startup $unset)
def test_no_availability_priority_in_db():
    assert mongo.providers.count_documents({"availability_priority": {"$exists": True}}) == 0


# Dashboard/my requirements response has no availability_priority
def test_dashboard_no_priority():
    for path in ["/api/dashboard", "/api/provider/requirements", "/api/me/profiles", "/api/matches"]:
        r = requests.get(f"{BASE_URL}{path}", headers=hdr())
        if r.status_code == 200:
            assert "availability_priority" not in r.text, path
