from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Response, status
from sqlalchemy import func, select

from app.auth import CurrentUser
from app.models import Interaction
from app.routers.customers import DbSession, get_customer_or_404
from app.schemas import (
    InteractionCreate,
    InteractionListResponse,
    InteractionRead,
    InteractionType,
)

router = APIRouter(
    prefix="/api/v1/customers/{customer_id}/interactions",
    tags=["interactions"],
)


@router.get("", response_model=InteractionListResponse)
def list_interactions(
    customer_id: int,
    db: DbSession,
    current_user: CurrentUser,
    interaction_type: Annotated[InteractionType | None, Query(alias="type")] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> InteractionListResponse:
    """List interactions for a customer ordered by most recent first."""
    customer = get_customer_or_404(db, customer_id)
    if customer.deleted_at is not None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")
    if current_user.role != "admin" and customer.owner_id not in (None, current_user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")

    filters = [Interaction.customer_id == customer_id]
    if interaction_type is not None:
        filters.append(Interaction.interaction_type == interaction_type)

    total = db.scalar(select(func.count()).select_from(Interaction).where(*filters)) or 0
    items = list(
        db.scalars(
            select(Interaction)
            .where(*filters)
            .order_by(Interaction.occurred_at.desc(), Interaction.id.desc())
            .limit(limit)
            .offset(offset)
        ).all()
    )

    return InteractionListResponse(
        items=[InteractionRead.model_validate(item) for item in items],
        total=total,
        limit=limit,
        offset=offset,
        has_more=(offset + len(items) < total),
    )


@router.post("", response_model=InteractionRead, status_code=status.HTTP_201_CREATED)
def create_interaction(
    customer_id: int,
    payload: InteractionCreate,
    db: DbSession,
    current_user: CurrentUser,
) -> InteractionRead:
    """Log a new interaction for a customer."""
    customer = get_customer_or_404(db, customer_id)
    if current_user.role != "admin" and customer.owner_id not in (None, current_user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")

    data = payload.model_dump(exclude_none=True)
    interaction = Interaction(customer_id=customer_id, **data)
    db.add(interaction)
    db.commit()
    db.refresh(interaction)
    return InteractionRead.model_validate(interaction)


@router.delete("/{interaction_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_interaction(
    customer_id: int,
    interaction_id: int,
    db: DbSession,
    current_user: CurrentUser,
) -> Response:
    """Delete a customer interaction."""
    customer = get_customer_or_404(db, customer_id)
    if current_user.role != "admin" and customer.owner_id not in (None, current_user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")
    interaction = db.scalar(
        select(Interaction).where(
            Interaction.id == interaction_id,
            Interaction.customer_id == customer_id,
        )
    )
    if interaction is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Interaction {interaction_id} not found for customer {customer_id}.",
        )

    db.delete(interaction)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
