# Vessel type grouped list (/api/config) + legacy vessel type migration checks
import os
import pytest
import requests
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv("/app/frontend/.env")
load_dotenv("/app/backend/.env")
BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")

GROUPS = [
    ("Cargo Ships", ["General Cargo Vessels", "Container Ships", "Bulk Carriers (Bulkers)", "Reefer Ships (Refrigerated Cargo)",
                     "Ro-Ro Ships (Roll-on/Roll-off)", "Livestock Carriers", "Heavy Lift / Project Cargo Vessels"]),
    ("Tankers", ["Crude Oil Tankers", "Product Tankers", "Chemical Tankers", "LNG Carriers (Liquefied Natural Gas)",
                 "LPG Carriers (Liquefied Petroleum Gas)", "Juice Tankers", "Wine Tankers"]),
    ("Passenger Vessels", ["Cruise Ships", "Ocean Liners", "Ferries (Pax / Car Ferries)", "High-Speed Craft (Catamarans/Hydrofoils)"]),
    ("Service & Specialized Vessels", ["Tugboats", "Dredgers", "Salvage Vessels", "Icebreakers", "Cable Layers", "Pipe Layers",
                                       "Research Vessels", "Offshore Supply Vessels (OSVs)"]),
]
LEGACY = ["Container", "Oil Tanker", "Chemical Tanker", "LNG / LPG Tanker", "Bulk Carrier", "General Cargo", "RoRo",
          "Passenger / Cruise", "Offshore / OSV", "Reefer", "Car Carrier"]


@pytest.fixture(scope="module")
def cfg():
    r = requests.get(f"{BASE_URL}/api/config", timeout=20)
    assert r.status_code == 200
    return r.json()


def test_vessel_types_flat(cfg):
    flat = [t for _, ts in GROUPS for t in ts]
    assert len(flat) == 26
    assert cfg["vessel_types"] == flat


def test_vessel_type_groups(cfg):
    got = [(g["group"], g["types"]) for g in cfg["vessel_type_groups"]]
    assert got == GROUPS


def test_other_config_fields_intact(cfg):
    for k in ("ranks", "sea_time", "coc_seeker", "coc_provider", "us_visa_seeker", "us_visa_provider", "otp_mode"):
        assert k in cfg


def test_no_legacy_values_in_db():
    db = MongoClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
    for coll in ("seekers", "providers", "crew_needs", "crew_need_alerts"):
        assert db[coll].count_documents({"vessel_type": {"$in": LEGACY}}) == 0, coll
    assert db.saved_searches.count_documents({"criteria.vessel_type": {"$in": LEGACY}}) == 0


def test_all_db_values_valid():
    db = MongoClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
    valid = set(t for _, ts in GROUPS for t in ts) | {"Any", "", None}
    bad = {}
    for coll in ("seekers", "providers", "crew_needs", "crew_need_alerts"):
        vals = set(db[coll].distinct("vessel_type")) - valid
        if vals:
            bad[coll] = vals
    vals = set(db.saved_searches.distinct("criteria.vessel_type")) - valid
    if vals:
        bad["saved_searches"] = vals
    assert not bad, bad
