from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import SavedView
from app.schemas import SavedViewCreate, SavedViewRead

router = APIRouter(prefix="/api/v1/views", tags=["views"])

DbSession = Annotated[Session, Depends(get_db)]


@router.get("", response_model=list[SavedViewRead])
def list_views(
    db: DbSession,
    entity_type: Annotated[str | None, Query()] = None,
) -> list[SavedViewRead]:
    stmt = select(SavedView).order_by(SavedView.created_at.desc())
    if entity_type:
        stmt = stmt.where(SavedView.entity_type == entity_type)
    items = list(db.scalars(stmt).all())
    return [SavedViewRead.model_validate(v) for v in items]


@router.post("", response_model=SavedViewRead, status_code=status.HTTP_201_CREATED)
def create_view(payload: SavedViewCreate, db: DbSession) -> SavedViewRead:
    view = SavedView(
        name=payload.name,
        entity_type=payload.entity_type,
        filters=payload.filters,
        sort=payload.sort,
    )
    db.add(view)
    db.commit()
    db.refresh(view)
    return SavedViewRead.model_validate(view)


@router.get("/{view_id}", response_model=SavedViewRead)
def get_view(view_id: int, db: DbSession) -> SavedViewRead:
    view = db.get(SavedView, view_id)
    if view is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="View not found")
    return SavedViewRead.model_validate(view)


@router.delete("/{view_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_view(view_id: int, db: DbSession) -> None:
    view = db.get(SavedView, view_id)
    if view is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="View not found")
    db.delete(view)
    db.commit()
