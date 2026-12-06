import csv
import io
from datetime import UTC
from typing import Annotated

from fastapi import APIRouter, File, HTTPException, Query, Response, UploadFile, status
from fastapi.responses import StreamingResponse
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.auth import CurrentUser
from app.models import Task
from app.routers.customers import DbSession, _parse_sort, _strip_optional, get_customer_or_404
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
    current_user: CurrentUser,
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
    if current_user.role != "admin":
        filters.append(Task.owner_id == current_user.id)
    filters.append(Task.deleted_at.is_(None))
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
    current_user: CurrentUser,
) -> TaskRead:
    """Create a new task, optionally linked to a customer and/or deal."""
    if payload.customer_id is not None:
        get_customer_or_404(db, payload.customer_id)
    if payload.deal_id is not None:
        get_deal_or_404(db, payload.deal_id)

    data = payload.model_dump()
    data["owner_id"] = current_user.id
    task = Task(**data)
    db.add(task)
    db.commit()
    loaded = _get_task_or_404(db, task.id)
    return TaskRead.model_validate(loaded)


@router.get("/{task_id}", response_model=TaskRead)
def get_task(
    task_id: int,
    db: DbSession,
    current_user: CurrentUser,
) -> TaskRead:
    """Fetch a single task by ID."""
    task = _get_task_or_404(db, task_id)
    if task.deleted_at is not None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    if current_user.role != "admin" and task.owner_id not in (None, current_user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")
    return TaskRead.model_validate(task)


@router.patch("/{task_id}", response_model=TaskRead)
def update_task(
    task_id: int,
    payload: TaskUpdate,
    db: DbSession,
    current_user: CurrentUser,
) -> TaskRead:
    """Partially update an existing task."""
    task = _get_task_or_404(db, task_id)
    if current_user.role != "admin" and task.owner_id not in (None, current_user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")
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


@router.post("/{task_id}/restore", response_model=TaskRead)
def restore_task(
    task_id: int,
    db: DbSession,
    current_user: CurrentUser,
) -> TaskRead:
    task = _get_task_or_404(db, task_id)
    if current_user.role != "admin" and task.owner_id not in (None, current_user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")
    task.deleted_at = None
    db.commit()
    db.refresh(task)
    return TaskRead.model_validate(task)


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(
    task_id: int,
    db: DbSession,
    current_user: CurrentUser,
) -> Response:
    """Delete a task by ID."""
    task = _get_task_or_404(db, task_id)
    if task.deleted_at is not None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found")
    if current_user.role != "admin" and task.owner_id not in (None, current_user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")
    from datetime import datetime
    task.deleted_at = datetime.now(UTC)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)

@router.get("/export")
def export_tasks(db: DbSession) -> StreamingResponse:
    stmt = (
        select(Task)
        .options(joinedload(Task.customer), joinedload(Task.deal))
        .order_by(Task.id.asc())
    )
    items = list(db.scalars(stmt).all())

    def generate():
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(
            [
                "id",
                "title",
                "description",
                "due_date",
                "status",
                "customer_id",
                "deal_id",
                "created_at",
            ]
        )
        yield buf.getvalue()
        buf.seek(0)
        buf.truncate(0)
        for t in items:
            writer.writerow(
                [
                    t.id,
                    t.title,
                    t.description,
                    t.due_date.isoformat() if t.due_date else "",
                    t.status,
                    t.customer_id if t.customer_id is not None else "",
                    t.deal_id if t.deal_id is not None else "",
                    t.created_at.isoformat(),
                ]
            )
            yield buf.getvalue()
            buf.seek(0)
            buf.truncate(0)

    return StreamingResponse(
        generate(),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="tasks.csv"'},
    )


@router.post("/import")
async def import_tasks(
    db: DbSession,
    file: UploadFile = File(...),  # noqa: B008
) -> dict:
    content = (await file.read()).decode("utf-8-sig")
    reader = csv.DictReader(io.StringIO(content))
    created = 0
    skipped = 0
    errors = []
    for idx, row in enumerate(reader, start=2):
        cid_raw = (row.get("customer_id") or "").strip()
        did_raw = (row.get("deal_id") or "").strip()
        cid = int(cid_raw) if cid_raw else None
        did = int(did_raw) if did_raw else None
        if cid is not None:
            try:
                get_customer_or_404(db, cid)
            except HTTPException:
                errors.append({"row": idx, "message": f"Customer {cid} not found"})
                skipped += 1
                continue
        if did is not None:
            try:
                get_deal_or_404(db, did)
            except HTTPException:
                errors.append({"row": idx, "message": f"Deal {did} not found"})
                skipped += 1
                continue
        due = (row.get("due_date") or "").strip()
        try:
            from datetime import date

            payload = TaskCreate(
                title=(row.get("title") or "").strip(),
                description=_strip_optional(row.get("description")),
                due_date=date.fromisoformat(due) if due else None,
                status=(row.get("status") or "pending").strip(),
                customer_id=cid,
                deal_id=did,
            )
        except Exception as exc:  # noqa: BLE001
            errors.append({"row": idx, "message": str(exc)})
            skipped += 1
            continue
        task = Task(**payload.model_dump())
        db.add(task)
        db.commit()
        created += 1
    return {"created": created, "skipped": skipped, "errors": errors}
