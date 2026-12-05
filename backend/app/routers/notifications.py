from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Task

router = APIRouter(prefix="/api/v1/notifications", tags=["notifications"])

DbSession = Annotated[Session, Depends(get_db)]


@router.get("")
def get_notifications(db: DbSession, limit: Annotated[int, Query(ge=1, le=50)] = 20) -> dict:
    today = datetime.now(UTC).date()
    overdue = list(
        db.scalars(
            select(Task)
            .where(Task.status == "pending")
            .where(Task.due_date.is_not(None))
            .where(Task.due_date < today)
            .order_by(Task.due_date.asc())
            .limit(limit)
        ).all()
    )
    due_today = list(
        db.scalars(
            select(Task)
            .where(Task.status == "pending")
            .where(Task.due_date == today)
            .order_by(Task.created_at.desc())
            .limit(limit)
        ).all()
    )
    items = []
    for t in overdue:
        items.append(
            {
                "type": "overdue",
                "title": f"Overdue: {t.title}",
                "id": t.id,
                "due_date": t.due_date.isoformat() if t.due_date else None,
            }
        )
    for t in due_today:
        items.append(
            {
                "type": "due_today",
                "title": f"Due today: {t.title}",
                "id": t.id,
                "due_date": t.due_date.isoformat() if t.due_date else None,
            }
        )
    return {"count": len(items), "items": items}
