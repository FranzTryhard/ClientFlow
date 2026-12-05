from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Response, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.models import Customer, Deal
from app.routers.customers import DbSession, _parse_sort, get_customer_or_404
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
) -> DealRead:
    """Create a new deal linked to an existing customer."""
    get_customer_or_404(db, payload.customer_id)

    deal = Deal(**payload.model_dump())
    db.add(deal)
    db.commit()
    loaded = _get_deal_or_404(db, deal.id)
    return DealRead.model_validate(loaded)


@router.get("/{deal_id}", response_model=DealRead)
def get_deal(
    deal_id: int,
    db: DbSession,
) -> DealRead:
    """Fetch a single deal by ID."""
    deal = _get_deal_or_404(db, deal_id)
    return DealRead.model_validate(deal)


@router.patch("/{deal_id}", response_model=DealRead)
def update_deal(
    deal_id: int,
    payload: DealUpdate,
    db: DbSession,
) -> DealRead:
    """Partially update an existing deal."""
    deal = _get_deal_or_404(db, deal_id)
    updates = payload.model_dump(exclude_unset=True)

    if "customer_id" in updates and updates["customer_id"] is not None:
        get_customer_or_404(db, updates["customer_id"])

    for field, value in updates.items():
        setattr(deal, field, value)

    db.commit()
    loaded = _get_deal_or_404(db, deal.id)
    return DealRead.model_validate(loaded)


@router.delete("/{deal_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_deal(
    deal_id: int,
    db: DbSession,
) -> Response:
    """Delete a deal by ID."""
    deal = _get_deal_or_404(db, deal_id)
    db.delete(deal)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
