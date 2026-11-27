# NEXUS RAJAN TRACKER PRO — Tenant middleware & resolver
# Reads X-Tenant-Slug header injected by Nginx, resolves to DB connection
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
from fastapi import Header, HTTPException, Depends, Request
from jose import JWTError
from .security import decode_token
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

async def get_tenant_session(request: Request, tenant: dict = Depends(resolve_tenant),
                             authorization: Optional[str] = Header(default=None)):
    """FastAPI dependency — yields an AsyncSession connected to tenant's DB."""
    # All tenants share one signing key, so a token must be checked against the tenant it is used on.
    if authorization and authorization.lower().startswith("bearer "):
        try:
            claims = decode_token(authorization[7:])
        except JWTError:
            claims = None  # the endpoint's own auth dependency answers 401
        if claims:
            if claims.get("tenant") != tenant["slug"]:
                raise HTTPException(status_code=403, detail="Token does not belong to this company")
            if claims.get("role") == "customer" and not request.url.path.startswith("/api/v1/portal"):
                raise HTTPException(status_code=403, detail="Customers can only use the portal")
    _, SessionMaker = await get_tenant_engine(
        tenant["db_name"], tenant["db_user"], tenant["db_pass"]
    )
    async with SessionMaker() as session:
        yield session

def invalidate_tenant_cache(slug: str):
    _tenant_cache.pop(slug, None)
