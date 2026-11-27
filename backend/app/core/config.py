# NEXUS RAJAN TRACKER PRO — Configuration
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
from pydantic_settings import BaseSettings
from typing import Optional

class Settings(BaseSettings):
    MASTER_DB_URL: str
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    UPLOAD_DIR: str = "/uploads"
    ENV: str = "development"
    REDIS_URL: str = "redis://tracker-redis:6379"
    SUPERADMIN_EMAIL: str = "admin@nexusrajan.dj"
    SUPERADMIN_PASSWORD: str = "changeme"
    COPYRIGHT: str = "© Copyright NEXUS RAJAN 2026 DJIBOUTI"
    LOCAL_TZ: str = "Africa/Djibouti"  # duty schedule times are local wall-clock times

    class Config:
        env_file = ".env"

settings = Settings()
