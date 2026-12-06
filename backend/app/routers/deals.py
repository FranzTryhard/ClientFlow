import csv
import io
from datetime import UTC
from typing import Annotated

from fastapi import APIRouter, File, HTTPException, Query, Response, UploadFile, status
from fastapi.responses import StreamingResponse
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.auth import CurrentUser
from app.models import Customer, Deal
from app.routers.customers import DbSession, _parse_sort, _strip_optional, get_customer_or_404
from app.schemas import DealCreate, DealListResponse, DealRead, DealStage, DealUpdate

router = APIRouter(prefix="/api/v1/deals", tags=["deals"])


def _get_deal_or_404(db: Session, deal_id: int) -> Deal:
    deal = db.scalar(select(Deal).options(joinedload(Deal.customer)).where(Deal.id == deal_id))
    if deal is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Deal {deal_id} not found.",
        )
    return deal


@router.get("", response_model=DealListResponse)
def list_deals(
    db: DbSession,
    current_user: CurrentUser,
    customer_id: Annotated[int | None, Query(ge=1)] = None,
    stage: Annotated[DealStage | None, Query()] = None,
    search: Annotated[
        str | None,
        Query(description="Filter by deal title or customer name"),
    ] = None,
    sort: Annotated[str | None, Query(description="Sort field:direction, e.g. title:asc")] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> DealListResponse:
    """List deals with optional customer, stage, search filters, and pagination."""
    filters = []
    if current_user.role != "admin":
        filters.append(Deal.owner_id == current_user.id)
    filters.append(Deal.deleted_at.is_(None))
    if customer_id is not None:
        filters.append(Deal.customer_id == customer_id)
    if stage is not None:
        filters.append(Deal.stage == stage)

    _deal_sort_map = {
        "title": Deal.title,
        "amount": Deal.amount,
        "stage": Deal.stage,
        "expected_close_date": Deal.expected_close_date,
        "created_at": Deal.created_at,
        "updated_at": Deal.updated_at,
    }
    _deal_order = _parse_sort(sort, _deal_sort_map, Deal.created_at.desc(), Deal.id.desc())
    base_count = select(func.count()).select_from(Deal)
    base_items = (
        select(Deal)
        .options(joinedload(Deal.customer))
        .order_by(*_deal_order)
        .limit(limit)
        .offset(offset)
    )

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        base_count = base_count.join(Deal.customer)
        base_items = base_items.join(Deal.customer)
        filters.append(
            or_(
                Deal.title.ilike(pattern),
                Customer.name.ilike(pattern),
                Customer.company.ilike(pattern),
            )
        )

    if filters:
        base_count = base_count.where(*filters)
        base_items = base_items.where(*filters)

    total = db.scalar(base_count) or 0
    items = list(db.scalars(base_items).all())

    return DealListResponse(
        items=[DealRead.model_validate(item) for item in items],
        total=total,
        limit=limit,
        offset=offset,
        has_more=(offset + len(items)) < total,
    )


@router.post("", response_model=DealRead, status_code=status.HTTP_201_CREATED)
def create_deal(
    payload: DealCreate,
    db: DbSession,
    current_user: CurrentUser,
) -> DealRead:
    """Create a new deal linked to an existing customer."""
    get_customer_or_404(db, payload.customer_id)

    data = payload.model_dump()
    data["owner_id"] = current_user.id
    deal = Deal(**data)
    db.add(deal)
    db.commit()
    loaded = _get_deal_or_404(db, deal.id)
    return DealRead.model_validate(loaded)


@router.get("/{deal_id}", response_model=DealRead)
def get_deal(
    deal_id: int,
    db: DbSession,
    current_user: CurrentUser,
) -> DealRead:
    """Fetch a single deal by ID."""
    deal = _get_deal_or_404(db, deal_id)
    if deal.deleted_at is not None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Deal not found")
    if current_user.role != "admin" and deal.owner_id not in (None, current_user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")
    return DealRead.model_validate(deal)


@router.patch("/{deal_id}", response_model=DealRead)
def update_deal(
    deal_id: int,
    payload: DealUpdate,
    db: DbSession,
    current_user: CurrentUser,
) -> DealRead:
    """Partially update an existing deal."""
    deal = _get_deal_or_404(db, deal_id)
    if current_user.role != "admin" and deal.owner_id not in (None, current_user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")
    old_stage = deal.stage
    updates = payload.model_dump(exclude_unset=True)

    if "customer_id" in updates and updates["customer_id"] is not None:
        get_customer_or_404(db, updates["customer_id"])

    for field, value in updates.items():
        setattr(deal, field, value)

    if "stage" in updates and updates.get("stage") != old_stage:
        from app.routers.activities import log_activity

        log_activity(
            db, "deal", deal.id, "stage_changed",
            actor=current_user.email, details=f"{old_stage} -> {deal.stage}",
        )
    db.commit()
    loaded = _get_deal_or_404(db, deal.id)
    return DealRead.model_validate(loaded)


@router.post("/{deal_id}/restore", response_model=DealRead)
def restore_deal(
    deal_id: int,
    db: DbSession,
    current_user: CurrentUser,
) -> DealRead:
    deal = _get_deal_or_404(db, deal_id)
    if current_user.role != "admin" and deal.owner_id not in (None, current_user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")
    deal.deleted_at = None
    db.commit()
    db.refresh(deal)
    loaded = _get_deal_or_404(db, deal.id)
    return DealRead.model_validate(loaded)


@router.delete("/{deal_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_deal(
    deal_id: int,
    db: DbSession,
    current_user: CurrentUser,
) -> Response:
    """Delete a deal by ID."""
    deal = _get_deal_or_404(db, deal_id)
    if deal.deleted_at is not None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Deal not found")
    if current_user.role != "admin" and deal.owner_id not in (None, current_user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")
    from datetime import datetime
    now = datetime.now(UTC)
    deal.deleted_at = now
    from app.models import Task
    tasks = db.query(Task).filter(Task.deal_id == deal_id, Task.deleted_at.is_(None)).all()
    for t in tasks:
        t.deleted_at = now
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/export")
def export_deals(db: DbSession) -> StreamingResponse:
    stmt = (
        select(Deal)
        .options(joinedload(Deal.customer))
        .order_by(Deal.id.asc())
    )
    items = list(db.scalars(stmt).all())

    def generate():
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(
            [
                "id",
                "customer_id",
                "title",
                "amount",
                "stage",
                "expected_close_date",
                "notes",
                "created_at",
            ]
        )
        yield buf.getvalue()
        buf.seek(0)
        buf.truncate(0)
        for d in items:
            writer.writerow(
                [
                    d.id,
                    d.customer_id,
                    d.title,
                    str(d.amount),
                    d.stage,
                    d.expected_close_date.isoformat() if d.expected_close_date else "",
                    d.notes,
                    d.created_at.isoformat(),
                ]
            )
            yield buf.getvalue()
            buf.seek(0)
            buf.truncate(0)

    return StreamingResponse(
        generate(),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="deals.csv"'},
    )


@router.post("/import")
async def import_deals(
    db: DbSession,
    file: UploadFile = File(...),  # noqa: B008
) -> dict:
    content = (await file.read()).decode("utf-8-sig")
    reader = csv.DictReader(io.StringIO(content))
    created = 0
    skipped = 0
    errors = []
    for idx, row in enumerate(reader, start=2):
        try:
            cid = int((row.get("customer_id") or "").strip())
        except ValueError:
            errors.append({"row": idx, "message": "Invalid customer_id"})
            skipped += 1
            continue
        try:
            get_customer_or_404(db, cid)
        except HTTPException:
            errors.append({"row": idx, "message": f"Customer {cid} not found"})
            skipped += 1
            continue
        try:
            from decimal import Decimal

            payload = DealCreate(
                customer_id=cid,
                title=(row.get("title") or "").strip(),
                amount=Decimal((row.get("amount") or "0").strip() or "0"),
                stage=(row.get("stage") or "qualified").strip(),
                expected_close_date=(row.get("expected_close_date") or "").strip() or None,
                notes=_strip_optional(row.get("notes")),
            )
        except Exception as exc:  # noqa: BLE001
            errors.append({"row": idx, "message": str(exc)})
            skipped += 1
            continue
        if payload.expected_close_date:
            from datetime import date

            payload.expected_close_date = date.fromisoformat(payload.expected_close_date)
        deal = Deal(**payload.model_dump())
        db.add(deal)
        db.commit()
        created += 1
    return {"created": created, "skipped": skipped, "errors": errors}
