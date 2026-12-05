from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Response, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.models import Task
from app.routers.customers import DbSession, _parse_sort, get_customer_or_404
from app.routers.deals import _get_deal_or_404 as get_deal_or_404
from app.schemas import TaskCreate, TaskListResponse, TaskRead, TaskStatus, TaskUpdate

router = APIRouter(prefix="/api/v1/tasks", tags=["tasks"])


def _get_task_or_404(db: Session, task_id: int) -> Task:
    task = db.scalar(
        select(Task)
        .options(joinedload(Task.customer), joinedload(Task.deal))
        .where(Task.id == task_id)
    )
    if task is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Task {task_id} not found.",
        )
    return task


@router.get("", response_model=TaskListResponse)
def list_tasks(
    db: DbSession,
    customer_id: Annotated[int | None, Query(ge=1)] = None,
    deal_id: Annotated[int | None, Query(ge=1)] = None,
    status_filter: Annotated[TaskStatus | None, Query(alias="status")] = None,
    search: Annotated[
        str | None,
        Query(description="Filter by task title or description"),
    ] = None,
    sort: Annotated[str | None, Query(description="Sort field:direction, e.g. title:asc")] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> TaskListResponse:
    """List tasks with optional customer, deal, status, search filters, and pagination."""
    filters = []
    if customer_id is not None:
        filters.append(Task.customer_id == customer_id)
    if deal_id is not None:
        filters.append(Task.deal_id == deal_id)
    if status_filter is not None:
        filters.append(Task.status == status_filter)

    _task_sort_map = {
        "title": Task.title,
        "status": Task.status,
        "due_date": Task.due_date,
        "created_at": Task.created_at,
        "updated_at": Task.updated_at,
    }
    _task_order = _parse_sort(
        sort,
        _task_sort_map,
        Task.due_date.asc().nullslast(),
        Task.created_at.desc(),
        Task.id.desc(),
    )
    base_count = select(func.count()).select_from(Task)
    base_items = (
        select(Task)
        .options(joinedload(Task.customer), joinedload(Task.deal))
        .order_by(*_task_order)
        .limit(limit)
        .offset(offset)
    )

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        filters.append(
            or_(
                Task.title.ilike(pattern),
                Task.description.ilike(pattern),
            )
        )

    if filters:
        base_count = base_count.where(*filters)
        base_items = base_items.where(*filters)

    total = db.scalar(base_count) or 0
    items = list(db.scalars(base_items).all())

    return TaskListResponse(
        items=[TaskRead.model_validate(item) for item in items],
        total=total,
        limit=limit,
        offset=offset,
        has_more=(offset + len(items)) < total,
    )


@router.post("", response_model=TaskRead, status_code=status.HTTP_201_CREATED)
def create_task(
    payload: TaskCreate,
    db: DbSession,
) -> TaskRead:
    """Create a new task, optionally linked to a customer and/or deal."""
    if payload.customer_id is not None:
        get_customer_or_404(db, payload.customer_id)
    if payload.deal_id is not None:
        get_deal_or_404(db, payload.deal_id)

    task = Task(**payload.model_dump())
    db.add(task)
    db.commit()
    loaded = _get_task_or_404(db, task.id)
    return TaskRead.model_validate(loaded)


@router.get("/{task_id}", response_model=TaskRead)
def get_task(
    task_id: int,
    db: DbSession,
) -> TaskRead:
    """Fetch a single task by ID."""
    task = _get_task_or_404(db, task_id)
    return TaskRead.model_validate(task)


@router.patch("/{task_id}", response_model=TaskRead)
def update_task(
    task_id: int,
    payload: TaskUpdate,
    db: DbSession,
) -> TaskRead:
    """Partially update an existing task."""
    task = _get_task_or_404(db, task_id)
    updates = payload.model_dump(exclude_unset=True)

    if "customer_id" in updates and updates["customer_id"] is not None:
        get_customer_or_404(db, updates["customer_id"])
    if "deal_id" in updates and updates["deal_id"] is not None:
        get_deal_or_404(db, updates["deal_id"])

    for field, value in updates.items():
        setattr(task, field, value)

    db.commit()
    loaded = _get_task_or_404(db, task.id)
    return TaskRead.model_validate(loaded)


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(
    task_id: int,
    db: DbSession,
) -> Response:
    """Delete a task by ID."""
    task = _get_task_or_404(db, task_id)
    db.delete(task)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)