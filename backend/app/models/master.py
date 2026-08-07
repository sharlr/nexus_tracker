# NEXUS RAJAN TRACKER PRO — Master DB SQLAlchemy models
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
from sqlalchemy import Column, Integer, String, Boolean, DateTime, Numeric, Text, ForeignKey
from sqlalchemy.sql import func
from ..core.database import Base

class Tenant(Base):
    __tablename__ = "tenants"
    id            = Column(Integer, primary_key=True)
    slug          = Column(String(60), unique=True, nullable=False)
    name          = Column(String(200), nullable=False)
    db_name       = Column(String(100), unique=True, nullable=False)
    db_user       = Column(String(100), unique=True, nullable=False)
    db_pass       = Column(String(200), nullable=False)
    logo_url      = Column(Text)
    is_active     = Column(Boolean, default=True)
    plan          = Column(String(50), default="starter")
    max_employees = Column(Integer, default=50)
    created_at    = Column(DateTime(timezone=True), server_default=func.now())
    expires_at    = Column(DateTime(timezone=True))

class SuperAdmin(Base):
    __tablename__ = "super_admins"
    id            = Column(Integer, primary_key=True)
    email         = Column(String(200), unique=True, nullable=False)
    hashed_pass   = Column(Text, nullable=False)
    full_name     = Column(String(200))
    is_active     = Column(Boolean, default=True)
    created_at    = Column(DateTime(timezone=True), server_default=func.now())

class BillingEvent(Base):
    __tablename__ = "billing_events"
    id            = Column(Integer, primary_key=True)
    tenant_id     = Column(Integer, ForeignKey("tenants.id"))
    event_type    = Column(String(50))
    amount        = Column(Numeric(10, 2))
    currency      = Column(String(10), default="USD")
    description   = Column(Text)
    created_at    = Column(DateTime(timezone=True), server_default=func.now())
