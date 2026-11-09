# Setup/cleanup helper for ChatFlow returning-user submission UI test (iteration 20)
import os, sys, json, uuid, asyncio
from datetime import datetime, timezone, timedelta
import jwt
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv

load_dotenv("/app/backend/.env")
db = AsyncIOMotorClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
OUT = "/tmp/chatflow_test_users.json"


def tok(uid, mobile):
    return jwt.encode({"user_id": uid, "mobile": mobile, "exp": datetime.now(timezone.utc) + timedelta(days=1)},
                      os.environ["JWT_SECRET"], algorithm="HS256")


async def setup():
    users = {}
    for name, role, mob in [("prov_ret", "provider", "+917000011101"), ("seek_ret", "seeker", "+917000011102"),
                            ("prov_new", "provider", "+917000011103")]:
        uid = "TEST_" + str(uuid.uuid4())
        u = {"id": uid, "mobile": mob, "mobile_key": mob[-10:], "role": role,
             "created_at": datetime.now(timezone.utc).isoformat()}
        await db.users.insert_one(dict(u))
        users[name] = {"user": u, "token": tok(uid, mob)}
    json.dump(users, open(OUT, "w"))
    print(json.dumps({k: v["user"]["id"] for k, v in users.items()}))


async def check():
    users = json.load(open(OUT))
    for k, v in users.items():
        uid = v["user"]["id"]
        p = await db.providers.find({"user_id": uid}, {"_id": 0, "id": 1, "company_name": 1, "rank": 1, "email": 1}).to_list(10)
        s = await db.seekers.find({"user_id": uid}, {"_id": 0, "id": 1, "name": 1, "rank": 1, "email": 1}).to_list(10)
        print(k, "providers:", p, "seekers:", s)


async def cleanup():
    users = json.load(open(OUT))
    for k, v in users.items():
        uid = v["user"]["id"]
        seekers = await db.seekers.find({"user_id": uid}, {"_id": 0, "id": 1}).to_list(10)
        for s in seekers:
            r = await db.crew_need_alerts.delete_many({"seeker_id": s["id"]})
            print("alerts deleted", r.deleted_count)
        print(k, "prov", (await db.providers.delete_many({"user_id": uid})).deleted_count,
              "seek", (await db.seekers.delete_many({"user_id": uid})).deleted_count,
              "docs", (await db.documents.delete_many({"user_id": uid})).deleted_count,
              "user", (await db.users.delete_one({"id": uid})).deleted_count)


asyncio.run({"setup": setup, "check": check, "cleanup": cleanup}[sys.argv[1]]())
