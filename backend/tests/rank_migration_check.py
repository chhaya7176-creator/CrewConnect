# Read-only check: legacy rank migration + find test users for UI (no writes)
import os, asyncio
from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
load_dotenv("/app/backend/.env")
OLD = ['Captain / Master', 'Oiler', 'Electrical Officer (ETO)']

async def main():
    db = AsyncIOMotorClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
    for c in ["seekers", "providers"]:
        print(c, "legacy:", await db[c].count_documents({"rank": {"$in": OLD}}), "total:", await db[c].count_documents({}))
        for n in ['Master (Captain)', 'Motorman / Oiler', 'Electro-Technical Officer (ETO)']:
            print("  ", n, await db[c].count_documents({"rank": n}))
    print("crew_needs legacy:", await db.crew_needs.count_documents({"ranks": {"$in": OLD}}), "total:", await db.crew_needs.count_documents({}))
    # any rank not in current list
    import sys; sys.path.insert(0, "/app/backend")
    u = await db.users.find_one({"mobile": {"$regex": "9999999999"}}, {"_id": 0, "id": 1, "mobile": 1, "role": 1, "account_type": 1})
    print("admin user:", u)
    s = await db.seekers.find_one({"user_id": {"$exists": True}}, {"_id": 0, "id": 1, "user_id": 1, "rank": 1})
    print("seeker sample:", s)
    cu = await db.users.find_one({"$or": [{"account_type": "company"}, {"is_company": True}, {"role": "company"}]}, {"_id": 0})
    print("company user:", {k: cu.get(k) for k in list(cu.keys())[:12]} if cu else None)
    print("user keys sample:", list((await db.users.find_one({}, {"_id": 0})).keys()))

asyncio.run(main())
