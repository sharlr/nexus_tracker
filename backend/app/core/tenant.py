# NEXUS RAJAN TRACKER PRO — Tenant middleware & resolver
# Reads X-Tenant-Slug header injected by Nginx, resolves to DB connection
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
from fastapi import Header, HTTPException, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from typing import Optional, AsyncGenerator
from .database import get_master_db, get_tenant_engine
from async_lru import alru_cache
import asyncio

# Cache tenant info for 60 seconds to avoid master DB hit on every request
_tenant_cache: dict = {}
_cache_ttl = 60

async def resolve_tenant(
    x_tenant_slug: Optional[str] = Header(default=None),
    master_db: AsyncSession = Depends(get_master_db)
) -> dict:
    """FastAPI dependency — resolves slug to tenant dict with DB credentials."""
    if not x_tenant_slug:
        raise HTTPException(status_code=400, detail="Missing tenant identifier")
    slug = x_tenant_slug.lower().strip()

    # Check cache
    import time
    cached = _tenant_cache.get(slug)
    if cached and time.time() - cached["_ts"] < _cache_ttl:
        return cached

    row = await master_db.execute(
        text("SELECT id, slug, name, db_name, db_user, db_pass, logo_url, is_active, max_employees FROM tenants WHERE slug = :slug"),
        {"slug": slug}
    )
    tenant = row.mappings().first()
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant not found")
    if not tenant["is_active"]:
        raise HTTPException(status_code=403, detail="Tenant account is suspended")

    result = dict(tenant)
    import time as t2
    result["_ts"] = t2.time()
    _tenant_cache[slug] = result
    return result

async def get_tenant_session(tenant: dict = Depends(resolve_tenant)):
    """FastAPI dependency — yields an AsyncSession connected to tenant's DB."""
    _, SessionMaker = await get_tenant_engine(
        tenant["db_name"], tenant["db_user"], tenant["db_pass"]
    )
    async with SessionMaker() as session:
        yield session

def invalidate_tenant_cache(slug: str):
    _tenant_cache.pop(slug, None)
