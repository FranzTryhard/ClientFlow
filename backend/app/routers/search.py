from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Customer, Deal, Task
from app.schemas import CustomerRead, DealRead, SearchResults, TaskRead

router = APIRouter(prefix="/api/v1/search", tags=["search"])

DbSession = Annotated[Session, Depends(get_db)]


@router.get("", response_model=SearchResults)
def search(
    db: DbSession,
    q: Annotated[str, Query(min_length=1, description="Search query")] = "",
    limit: Annotated[int, Query(ge=1, le=20)] = 8,
) -> SearchResults:
    query = q.strip()
    if not query:
        return SearchResults(query=query, customers=[], deals=[], tasks=[])

    pattern = f"%{query}%"

    customers = list(
        db.scalars(
            select(Customer)
            .where(
                or_(
                    Customer.name.ilike(pattern),
                    Customer.email.ilike(pattern),
                    Customer.company.ilike(pattern),
                )
            )
            .order_by(Customer.created_at.desc())
            .limit(limit)
        ).all()
    )

    deals = list(
        db.scalars(
            select(Deal)
            .options(joinedload(Deal.customer))
            .join(Deal.customer)
            .where(
                or_(
                    Deal.title.ilike(pattern),
                    Deal.notes.ilike(pattern),
                    Customer.name.ilike(pattern),
                    Customer.company.ilike(pattern),
                )
            )
            .order_by(Deal.created_at.desc())
            .limit(limit)
        ).all()
    )

    tasks = list(
        db.scalars(
            select(Task)
            .options(joinedload(Task.customer), joinedload(Task.deal))
            .where(
                or_(
                    Task.title.ilike(pattern),
                    Task.description.ilike(pattern),
                )
            )
            .order_by(Task.created_at.desc())
            .limit(limit)
        ).all()
    )

    return SearchResults(
        query=query,
        customers=[CustomerRead.model_validate(c) for c in customers],
        deals=[DealRead.model_validate(d) for d in deals],
        tasks=[TaskRead.model_validate(t) for t in tasks],
    )
