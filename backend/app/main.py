from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.config import settings
from app.rate_limit import limiter
from app.routers.activities import router as activities_router
from app.routers.attachments import router as attachments_router
from app.routers.auth import router as auth_router
from app.routers.customers import router as customers_router
from app.routers.dashboard import router as dashboard_router
from app.routers.deals import router as deals_router
from app.routers.emails import router as emails_router
from app.routers.imports import router as imports_router
from app.routers.interactions import router as interactions_router
from app.routers.notifications import router as notifications_router
from app.routers.reports import router as reports_router
from app.routers.search import router as search_router
from app.routers.tasks import router as tasks_router
from app.routers.views import router as views_router

app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    description="ClientFlow CRM REST API",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.include_router(activities_router)
app.include_router(attachments_router)
app.include_router(auth_router)
app.include_router(customers_router)
app.include_router(dashboard_router)
app.include_router(interactions_router)
app.include_router(notifications_router)
app.include_router(reports_router)
app.include_router(deals_router)
app.include_router(emails_router)
app.include_router(imports_router)
app.include_router(search_router)
app.include_router(tasks_router)
app.include_router(views_router)


@app.get("/health", tags=["health"])
def health_check() -> dict[str, str]:
    """Basic liveness endpoint."""
    return {"status": "ok"}
