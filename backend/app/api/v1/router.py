# NEXUS RAJAN TRACKER PRO — API v1 router
from fastapi import APIRouter
from .endpoints import auth, superadmin, employees, duty_schedules
from .endpoints import checkin, visits, tasks, reports, alerts, hr_settings, clients, portal

api_router = APIRouter(prefix="/api/v1")

api_router.include_router(auth.router)
api_router.include_router(superadmin.router)
api_router.include_router(employees.router)
api_router.include_router(duty_schedules.router)
api_router.include_router(checkin.router)
api_router.include_router(visits.router)
api_router.include_router(tasks.router)
api_router.include_router(reports.router)
api_router.include_router(alerts.router)
api_router.include_router(hr_settings.router)
api_router.include_router(clients.router)
api_router.include_router(portal.router)
