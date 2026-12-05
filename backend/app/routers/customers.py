from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Customer
from app.schemas import (
    CustomerCreate,
    CustomerListResponse,
    CustomerRead,
    CustomerStatus,
    CustomerUpdate,
)

router = APIRouter(prefix="/api/v1/customers", tags=["customers"])

DbSession = Annotated[Session, Depends(get_db)]


def _parse_sort(sort, sort_map, *default):
    if not sort:
        return list(default)
    parts = sort.split(":")
    field = parts[0].strip()
    direction = parts[1].strip().lower() if len(parts) > 1 else "desc"
    col = sort_map.get(field)
    if col is None:
        return list(default)
    ordered = col.asc() if direction == "asc" else col.desc()
    return [ordered]


def get_customer_or_404(db: Session, customer_id: int) -> Customer:
    """Return a customer by ID or raise HTTP 404."""
    customer = db.get(Customer, customer_id)
    if customer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Customer {customer_id} not found.",
        )
    return customer


@router.get("", response_model=CustomerListResponse)
def list_customers(
    db: DbSession,
    search: Annotated[
        str | None,
        Query(description="Filter by name, email, or company"),
    ] = None,
    customer_status: Annotated[CustomerStatus | None, Query(alias="status")] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
    sort: Annotated[str | None, Query(description="Sort field:direction, e.g. name:asc")] = None,
) -> CustomerListResponse:
    """List customers with optional search, status filter, sort, and pagination."""
    filters = []
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        filters.append(
            or_(
                Customer.name.ilike(pattern),
                Customer.email.ilike(pattern),
                Customer.company.ilike(pattern),
            )
        )
    if customer_status is not None:
        filters.append(Customer.status == customer_status)

    count_stmt = select(func.count()).select_from(Customer)
    _sort_map = {
        "name": Customer.name,
        "email": Customer.email,
        "company": Customer.company,
        "status": Customer.status,
        "created_at": Customer.created_at,
        "updated_at": Customer.updated_at,
    }
    _order = _parse_sort(sort, _sort_map, Customer.created_at.desc(), Customer.id.desc())
    items_stmt = (
        select(Customer)
        .order_by(*_order)
        .limit(limit)
        .offset(offset)
    )
    if filters:
        count_stmt = count_stmt.where(*filters)
        items_stmt = items_stmt.where(*filters)

    total = db.scalar(count_stmt) or 0
    items = list(db.scalars(items_stmt).all())

    return CustomerListResponse(
        items=[CustomerRead.model_validate(item) for item in items],
        total=total,
        limit=limit,
        offset=offset,
        has_more=(offset + len(items)) < total,
    )


@router.post("", response_model=CustomerRead, status_code=status.HTTP_201_CREATED)
def create_customer(
    payload: CustomerCreate,
    db: DbSession,
) -> CustomerRead:
    """Create a new customer record."""
    customer = Customer(**payload.model_dump())
    db.add(customer)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A customer with this email already exists.",
        ) from exc

    db.refresh(customer)
    return CustomerRead.model_validate(customer)


@router.get("/{customer_id}", response_model=CustomerRead)
def get_customer(
    customer_id: int,
    db: DbSession,
) -> CustomerRead:
    """Fetch a single customer by ID."""
    customer = get_customer_or_404(db, customer_id)
    return CustomerRead.model_validate(customer)


@router.patch("/{customer_id}", response_model=CustomerRead)
def update_customer(
    customer_id: int,
    payload: CustomerUpdate,
    db: DbSession,
) -> CustomerRead:
    """Partially update an existing customer."""
    customer = get_customer_or_404(db, customer_id)
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(customer, field, value)

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A customer with this email already exists.",
        ) from exc

    db.refresh(customer)
    return CustomerRead.model_validate(customer)


@router.delete("/{customer_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_customer(
    customer_id: int,
    db: DbSession,
) -> Response:
    """Delete a customer by ID."""
    customer = get_customer_or_404(db, customer_id)
    db.delete(customer)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
