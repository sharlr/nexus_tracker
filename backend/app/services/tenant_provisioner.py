# NEXUS RAJAN TRACKER PRO — Tenant provisioner
# Creates a new PostgreSQL database + applies schema when a client is onboarded
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
import asyncpg
import os
import secrets
import string
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import text
from ..core.config import settings
from ..core.security import hash_password

def _generate_password(length=32) -> str:
    alphabet = string.ascii_letters + string.digits
    return "".join(secrets.choice(alphabet) for _ in range(length))

def _parse_master_url():
    url = settings.MASTER_DB_URL
    url = url.replace("postgresql+asyncpg://", "").replace("postgresql://", "")
    creds, rest = url.split("@")
    user, password = creds.split(":")
    host_db = rest.split("/")
    host = host_db[0]
    return user, password, host

async def provision_tenant(slug: str, company_name: str, master_db: AsyncSession) -> dict:
    """
    1. Generate DB credentials
    2. Create PostgreSQL user + database
    3. Apply tenant schema
    4. Insert tenant row in master DB
    5. Create first admin user in tenant DB
    """
    slug = slug.lower().replace(" ", "_").replace("-", "_")
    db_name = f"tracker_{slug}"
    db_user = f"tr_{slug}"[:63]
    db_pass = _generate_password()

    pg_user, pg_pass, pg_host = _parse_master_url()

    # Connect to postgres superuser to create DB + user
    conn = await asyncpg.connect(
        host=pg_host, user=pg_user, password=pg_pass, database="tracker_master"
    )
    try:
        await conn.execute(f"CREATE USER {db_user} WITH PASSWORD '{db_pass}'")
        await conn.execute(f"CREATE DATABASE {db_name} OWNER {db_user}")
        await conn.execute(f"GRANT ALL PRIVILEGES ON DATABASE {db_name} TO {db_user}")
    finally:
        await conn.close()

    # Apply schema to new tenant DB
    schema_path = os.path.join(os.path.dirname(__file__), "../models/tenant_schema.sql")
    with open(schema_path) as fh:
        schema_sql = fh.read()

    tenant_conn = await asyncpg.connect(
        host=pg_host, user=db_user, password=db_pass, database=db_name
    )
    try:
        await tenant_conn.execute(schema_sql)
    finally:
        await tenant_conn.close()
    await apply_tenant_migrations(pg_host, db_name, db_user, db_pass)

    # Insert tenant in master DB
    await master_db.execute(
        text("""
            INSERT INTO tenants (slug, name, db_name, db_user, db_pass)
            VALUES (:slug, :name, :db_name, :db_user, :db_pass)
        """),
        {"slug": slug, "name": company_name, "db_name": db_name,
         "db_user": db_user, "db_pass": db_pass}
    )
    await master_db.commit()

    return {"slug": slug, "db_name": db_name, "db_user": db_user, "db_pass": db_pass}

async def deprovision_tenant(slug: str, master_db: AsyncSession):
    """Remove tenant DB and master record (irreversible — client data destroyed)."""
    row = await master_db.execute(
        text("SELECT db_name, db_user FROM tenants WHERE slug = :slug"), {"slug": slug}
    )
    tenant = row.mappings().first()
    if not tenant:
        raise ValueError("Tenant not found")

    pg_user, pg_pass, pg_host = _parse_master_url()
    conn = await asyncpg.connect(
        host=pg_host, user=pg_user, password=pg_pass, database="tracker_master"
    )
    try:
        # FORCE: API workers keep pooled connections to every tenant DB they have served
        await conn.execute(f"DROP DATABASE IF EXISTS {tenant['db_name']} WITH (FORCE)")
        await conn.execute(f"DROP USER IF EXISTS {tenant['db_user']}")
    finally:
        await conn.close()

    await master_db.execute(
        text("DELETE FROM tenants WHERE slug = :slug"), {"slug": slug}
    )
    await master_db.commit()

_MIGRATIONS_PATH = os.path.join(os.path.dirname(__file__), "../models/tenant_migrations.sql")


async def apply_tenant_migrations(host: str, db_name: str, db_user: str, db_pass: str):
    """Run the idempotent upgrade script on one tenant DB (advisory lock: API workers start in parallel)."""
    with open(_MIGRATIONS_PATH) as fh:
        sql = fh.read()
    conn = await asyncpg.connect(host=host, user=db_user, password=db_pass, database=db_name)
    try:
        await conn.execute("SELECT pg_advisory_lock(727001)")
        try:
            await conn.execute(sql)
        finally:
            await conn.execute("SELECT pg_advisory_unlock(727001)")
    finally:
        await conn.close()


async def migrate_all_tenants(master_db: AsyncSession, logger):
    _, _, host = _parse_master_url()
    rows = await master_db.execute(text("SELECT slug, db_name, db_user, db_pass FROM tenants"))
    for t in rows.mappings():
        try:
            await apply_tenant_migrations(host, t["db_name"], t["db_user"], t["db_pass"])
        except Exception as exc:  # one broken tenant must not stop the API for the others
            logger.error(f"Migration failed for tenant {t['slug']}: {exc}")
