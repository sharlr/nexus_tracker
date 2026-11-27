# NEXUS RAJAN TRACKER PRO — shared auth dependencies for tenant endpoints
# © Copyright NEXUS RAJAN 2026 DJIBOUTI
from fastapi import Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError
from .security import decode_token

oauth2 = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")

STAFF = ("admin", "manager", "hr", "supervisor")
MANAGERS = ("admin", "manager")


async def get_current_user(token: str = Depends(oauth2)) -> dict:
    try:
        return decode_token(token)
    except JWTError:
        raise HTTPException(401, "Invalid token")


def require_roles(*roles):
    async def checker(user=Depends(get_current_user)):
        if user.get("role") not in roles:
            raise HTTPException(403, "Insufficient permissions")
        return user
    return checker


def team_filter(user: dict, column: str = "u") -> str:
    """SQL fragment limiting a users-alias to the caller's team when the caller is a supervisor."""
    if user.get("role") == "supervisor":
        return f" AND ({column}.supervisor_id = {int(user['sub'])} OR {column}.id = {int(user['sub'])})"
    return ""
