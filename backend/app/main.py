# NEXUS RAJAN TRACKER PRO — FastAPI application entry point
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager
import os, logging, asyncio

from .core.database import init_master_db
from .core.config import settings
from .core.security import hash_password
from .api.v1.router import api_router
from sqlalchemy import text

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("nexus_tracker")

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("NEXUS RAJAN TRACKER PRO — Starting up")
    await init_master_db()

    # Bootstrap super-admin on first run
    from .core.database import MasterSession
    async with MasterSession() as db:
        existing = await db.execute(
            text("SELECT id FROM super_admins WHERE email=:e"),
            {"e": settings.SUPERADMIN_EMAIL}
        )
        if not existing.scalar():
            # ON CONFLICT: both uvicorn workers run this on first boot
            await db.execute(text("""
                INSERT INTO super_admins (email, hashed_pass, full_name)
                VALUES (:email, :pass, 'NEXUS RAJAN Super Admin')
                ON CONFLICT (email) DO NOTHING
            """), {
                "email": settings.SUPERADMIN_EMAIL,
                "pass": hash_password(settings.SUPERADMIN_PASSWORD)
            })
            await db.commit()
            logger.info(f"Super-admin created: {settings.SUPERADMIN_EMAIL}")

    from .services.tenant_provisioner import migrate_all_tenants
    from .services.alert_engine import scheduler_loop
    async with MasterSession() as db:
        await migrate_all_tenants(db, logger)
    scheduler = asyncio.create_task(scheduler_loop(logger))

    os.makedirs(os.path.join(settings.UPLOAD_DIR, "logos"), exist_ok=True)
    os.makedirs(os.path.join(settings.UPLOAD_DIR, "avatars"), exist_ok=True)
    os.makedirs(os.path.join(settings.UPLOAD_DIR, "visits"), exist_ok=True)
    logger.info("NEXUS RAJAN TRACKER PRO — Ready")
    yield
    scheduler.cancel()
    logger.info("NEXUS RAJAN TRACKER PRO — Shutting down")

app = FastAPI(
    title="NEXUS RAJAN TRACKER PRO API",
    description="Multi-tenant field employee GPS tracking platform. © Copyright NEXUS RAJAN 2026 DJIBOUTI",
    version="2.0.0",
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Nginx handles subdomain routing; tighten in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)

# Serve uploaded files
upload_dir = settings.UPLOAD_DIR
os.makedirs(upload_dir, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=upload_dir), name="uploads")

@app.get("/health")
async def health():
    return {"status": "ok", "app": "NEXUS RAJAN TRACKER PRO",
            "copyright": settings.COPYRIGHT}

@app.exception_handler(Exception)
async def global_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled error: {exc}")
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})
