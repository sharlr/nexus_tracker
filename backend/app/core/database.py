# NEXUS RAJAN TRACKER PRO — Database engine manager
# One master DB (tenant registry) + one DB per tenant
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase
from .config import settings
from typing import Dict
import asyncio

class Base(DeclarativeBase):
    pass

# Master engine (tenant registry)
master_engine = create_async_engine(
    settings.MASTER_DB_URL.replace("postgresql://", "postgresql+asyncpg://"),
    pool_pre_ping=True, pool_size=5, max_overflow=10
)
MasterSession = async_sessionmaker(master_engine, expire_on_commit=False)

# Per-tenant engine cache
_tenant_engines: Dict[str, any] = {}
_tenant_sessions: Dict[str, any] = {}

def get_tenant_db_url(db_name: str, db_user: str, db_pass: str) -> str:
    host = settings.MASTER_DB_URL.split("@")[1].split("/")[0]
    return f"postgresql+asyncpg://{db_user}:{db_pass}@{host}/{db_name}"

async def get_tenant_engine(db_name: str, db_user: str, db_pass: str):
    # Keyed by credentials too: a company deleted and re-created with the same slug gets a new DB password
    key = f"{db_name}:{db_user}:{db_pass}"
    if key not in _tenant_engines:
        url = get_tenant_db_url(db_name, db_user, db_pass)
        _tenant_engines[key] = create_async_engine(
            url, pool_pre_ping=True, pool_size=5, max_overflow=10
        )
        _tenant_sessions[key] = async_sessionmaker(
            _tenant_engines[key], expire_on_commit=False
        )
    return _tenant_engines[key], _tenant_sessions[key]

async def get_master_db():
    async with MasterSession() as session:
        yield session

async def init_master_db():
    """Create master tables on startup."""
    async with master_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
