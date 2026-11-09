# Per-row experience (sea_time / priority / coc / us_visa) for company bulk requirements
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
MOBILE = "+917000033301"
URL = f"{BASE_URL}/api/provider/requirements/bulk"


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


def common(rows):
    return {"mobile": MOBILE, "consent": True, "company_name": "TEST_PerRowCo", "email": "test_perrow@example.com",
            "is_rpsl": False, "rpsl_number": "", "requirements": rows}


def row(**kw):
    d = {"rank": "Master (Captain)", "vessel_type": "Bulk Carriers (Bulkers)", "availability": "Immediate", "sea_time": "9–18 months",
         "sea_time_priority": "Mandatory", "coc": ["India"], "us_visa": "Must Have"}
    d.update(kw)
    return d


# Missing sea_time / coc / us_visa per row -> 400 (or 422 if field absent)
@pytest.mark.parametrize("field,val", [("sea_time", ""), ("coc", []), ("us_visa", "")])
def test_row_missing_field_400(field, val):
    r = requests.post(URL, json=common([row(), row(**{field: val})]), headers=hdr())
    assert r.status_code == 400, r.text
    assert "Requirement 2" in r.json()["detail"]
    assert mongo.providers.count_documents({"user_id": UID}) == 0


@pytest.mark.parametrize("field", ["sea_time", "coc", "us_visa"])
def test_row_absent_field_rejected(field):
    rr = row(); rr.pop(field)
    r = requests.post(URL, json=common([rr]), headers=hdr())
    assert r.status_code in (400, 422), r.text


def test_bad_date_400():
    r = requests.post(URL, json=common([row(availability="2026-04-20")]), headers=hdr())
    assert r.status_code == 400


# 3 rows with different per-row values -> 3 docs, each with own values
def test_three_rows_per_row_values():
    rows = [row(rank="Master (Captain)", sea_time="0–9 months", sea_time_priority="Mandatory", coc=["India"], us_visa="Must Have"),
            row(rank="Chief Officer", vessel_type="Product Tankers", sea_time="18–30 months", sea_time_priority="Preferred",
                coc=["UK", "Singapore"], us_visa="Preferred", availability="20/04/2026"),
            row(rank="Second Engineer", vessel_type="Dredgers", sea_time="30+ months", coc=["Any"], us_visa="Not Required")]
    r = requests.post(URL, json=common(rows), headers=hdr())
    assert r.status_code == 200, r.text
    assert r.json()["count"] == 3
    docs = {d["rank"]: d for d in mongo.providers.find({"user_id": UID}, {"_id": 0})}
    assert len(docs) == 3
    for x in rows:
        d = docs[x["rank"]]
        for k in ["vessel_type", "sea_time", "sea_time_priority", "coc", "us_visa", "availability"]:
            assert d[k] == x[k], (k, d[k], x[k])
        assert d["company_name"] == "TEST_PerRowCo" and d["email"] == "test_perrow@example.com" and d["mobile"] == MOBILE
        assert x["sea_time"] in d["summary"]
