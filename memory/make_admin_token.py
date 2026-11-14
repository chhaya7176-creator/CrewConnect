import os, jwt, asyncio
from datetime import datetime, timezone, timedelta
from dotenv import load_dotenv
load_dotenv('/app/backend/.env')
from motor.motor_asyncio import AsyncIOMotorClient
async def main():
    db = AsyncIOMotorClient(os.environ['MONGO_URL'])[os.environ['DB_NAME']]
    admins = [m.strip() for m in os.environ.get('ADMIN_MOBILES','').split(',') if m.strip()]
    u = await db.users.find_one({"mobile": {"$in": admins}})
    if not u:
        u = {"id": "test-admin-avail", "mobile": admins[0], "mobile_key": admins[0][-10:], "created_at": datetime.now(timezone.utc).isoformat()}
        await db.users.insert_one(dict(u))
    print(jwt.encode({"user_id": u["id"], "mobile": u["mobile"], "exp": datetime.now(timezone.utc)+timedelta(hours=2)}, os.environ.get('JWT_SECRET','dev_secret'), algorithm="HS256"))
asyncio.run(main())
