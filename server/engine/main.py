from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
import os, hmac

app = FastAPI()

# On Render's free tier the engine has a public URL, so only the API (which knows
# ENGINE_KEY) may control it. Unset locally, where the engine is only on the Docker network.
ENGINE_KEY = os.environ.get('ENGINE_KEY')

@app.middleware('http')
async def require_engine_key(request: Request, call_next):
    if ENGINE_KEY and request.url.path != '/health' and         not hmac.compare_digest(request.headers.get('X-Engine-Key', ''), ENGINE_KEY):
        return JSONResponse({"detail": {"message": "Forbidden"}}, status_code=403)
    return await call_next(request)

from tortoise.contrib.fastapi import register_tortoise
from lib.db import TORTOISE_ORM
register_tortoise(app, config=TORTOISE_ORM, generate_schemas=False)

@app.get('/health')
async def health_check():
    return {"status": "ok"}

from views import router
app.include_router(router)