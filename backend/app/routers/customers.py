import csv
import io
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, status
from fastapi.responses import StreamingResponse
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import CurrentUser
from app.database import get_db
from app.models import Customer
from app.schemas import (
    CustomerCreate,
    CustomerListResponse,
    CustomerRead,
    CustomerStatus,
    CustomerUpdate,
    _strip_optional,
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
    current_user: CurrentUser,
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
    filters.append(Customer.deleted_at.is_(None))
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
    current_user: CurrentUser,
) -> CustomerRead:
    """Create a new customer record."""
    data = payload.model_dump()
    data["owner_id"] = current_user.id
    customer = Customer(**data)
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
    current_user: CurrentUser,
) -> CustomerRead:
    """Fetch a single customer by ID."""
    customer = get_customer_or_404(db, customer_id)
    if customer.deleted_at is not None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")
    if current_user.role != "admin" and customer.owner_id not in (None, current_user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")
    return CustomerRead.model_validate(customer)


@router.patch("/{customer_id}", response_model=CustomerRead)
def update_customer(
    customer_id: int,
    payload: CustomerUpdate,
    db: DbSession,
    current_user: CurrentUser,
) -> CustomerRead:
    """Partially update an existing customer."""
    customer = get_customer_or_404(db, customer_id)
    if current_user.role != "admin" and customer.owner_id not in (None, current_user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")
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


@router.post("/{customer_id}/restore", response_model=CustomerRead)
def restore_customer(
    customer_id: int,
    db: DbSession,
    current_user: CurrentUser,
) -> CustomerRead:
    customer = get_customer_or_404(db, customer_id)
    if current_user.role != "admin" and customer.owner_id not in (None, current_user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")
    customer.deleted_at = None
    db.commit()
    db.refresh(customer)
    return CustomerRead.model_validate(customer)


@router.delete("/{customer_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_customer(
    customer_id: int,
    db: DbSession,
    current_user: CurrentUser,
) -> Response:
    """Delete a customer by ID."""
    customer = get_customer_or_404(db, customer_id)
    if customer.deleted_at is not None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")
    if current_user.role != "admin" and customer.owner_id not in (None, current_user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")
    now = datetime.now(UTC)
    customer.deleted_at = now
    from app.models import Deal, Task
    deals = db.query(Deal).filter(Deal.customer_id == customer_id, Deal.deleted_at.is_(None)).all()
    for d in deals:
        d.deleted_at = now
    tasks = db.query(Task).filter(Task.customer_id == customer_id, Task.deleted_at.is_(None)).all()
    for t in tasks:
        t.deleted_at = now
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/export")
def export_customers(
    db: DbSession,
    search: Annotated[str | None, Query()] = None,
    customer_status: Annotated[CustomerStatus | None, Query(alias="status")] = None,
) -> StreamingResponse:
    """Export customers as CSV."""
    filters = []
    filters.append(Customer.deleted_at.is_(None))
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

    stmt = select(Customer).order_by(Customer.id.asc())
    if filters:
        stmt = stmt.where(*filters)
    items = list(db.scalars(stmt).all())

    def generate():
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(
            ["id", "name", "email", "phone", "company", "status", "notes", "created_at"]
        )
        yield buf.getvalue()
        buf.seek(0)
        buf.truncate(0)
        for c in items:
            writer.writerow(
                [
                    c.id,
                    c.name,
                    c.email,
                    c.phone,
                    c.company,
                    c.status,
                    c.notes,
                    c.created_at.isoformat(),
                ]
            )
            yield buf.getvalue()
            buf.seek(0)
            buf.truncate(0)

    return StreamingResponse(
        generate(),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="customers.csv"'},
    )


@router.post("/import")
async def import_customers(
    db: DbSession,
    file: UploadFile = File(...),  # noqa: B008
) -> dict:
    """Import customers from a CSV file."""
    content = (await file.read()).decode("utf-8-sig")
    reader = csv.DictReader(io.StringIO(content))
    created = 0
    skipped = 0
    errors: list[dict] = []
    for idx, row in enumerate(reader, start=2):
        try:
            payload = CustomerCreate(
                name=(row.get("name") or "").strip(),
                email=(row.get("email") or "").strip(),
                phone=_strip_optional(row.get("phone")),
                company=_strip_optional(row.get("company")),
                status=(row.get("status") or "lead").strip(),
                notes=_strip_optional(row.get("notes")),
            )
        except Exception as exc:  # noqa: BLE001
            errors.append({"row": idx, "message": str(exc)})
            skipped += 1
            continue
        try:
            customer = Customer(**payload.model_dump())
            db.add(customer)
            db.commit()
            created += 1
        except IntegrityError:
            db.rollback()
            errors.append({"row": idx, "message": "A customer with this email already exists."})
            skipped += 1
    return {"created": created, "skipped": skipped, "errors": errors}
