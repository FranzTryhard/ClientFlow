from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Activity
from app.schemas import ActivityListResponse, ActivityRead

router = APIRouter(prefix="/api/v1/activities", tags=["activities"])

DbSession = Annotated[Session, Depends(get_db)]


@router.get("", response_model=ActivityListResponse)
def list_activities(
    db: DbSession,
    entity_type: Annotated[str | None, Query()] = None,
    entity_id: Annotated[int | None, Query()] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> ActivityListResponse:
    filters = []
    if entity_type:
        filters.append(Activity.entity_type == entity_type)
    if entity_id is not None:
        filters.append(Activity.entity_id == entity_id)
    count_stmt = select(func.count()).select_from(Activity)
    items_stmt = (
        select(Activity)
        .order_by(Activity.created_at.desc(), Activity.id.desc())
        .limit(limit)
        .offset(offset)
    )
    if filters:
        count_stmt = count_stmt.where(*filters)
        items_stmt = items_stmt.where(*filters)
    total = db.scalar(count_stmt) or 0
    items = list(db.scalars(items_stmt).all())
    return ActivityListResponse(
        items=[ActivityRead.model_validate(a) for a in items],
        total=total,
        limit=limit,
        offset=offset,
        has_more=(offset + len(items)) < total,
    )


def log_activity(
    db: Session,
    entity_type: str,
    entity_id: int,
    action: str,
    actor: str | None = None,
    details: str | None = None,
) -> None:
    entry = Activity(
        entity_type=entity_type,
        entity_id=entity_id,
        action=action,
        actor=actor,
        details=details,
    )
    db.add(entry)
    db.commit()
