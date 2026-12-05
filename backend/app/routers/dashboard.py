from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Customer, Deal, Interaction, Task
from app.schemas import DashboardSummary

router = APIRouter(prefix="/api/v1/dashboard", tags=["dashboard"])

DbSession = Annotated[Session, Depends(get_db)]


def _build_summary(db: Session) -> DashboardSummary:
    # Customers by status
    customer_total = db.scalar(select(func.count()).select_from(Customer)) or 0
    customer_by_status = {"lead": 0, "active": 0, "inactive": 0}
    for status, count in db.execute(
        select(Customer.status, func.count()).group_by(Customer.status)
    ).all():
        if status in customer_by_status:
            customer_by_status[status] = count

    # Deals
    deal_total = db.scalar(select(func.count()).select_from(Deal)) or 0
    open_stages = ("qualified", "proposal", "negotiation")
    open_count = db.scalar(
        select(func.count()).select_from(Deal).where(Deal.stage.in_(open_stages))
    ) or 0
    won_count = db.scalar(
        select(func.count()).select_from(Deal).where(Deal.stage == "won")
    ) or 0
    lost_count = db.scalar(
        select(func.count()).select_from(Deal).where(Deal.stage == "lost")
    ) or 0
    open_value = db.scalar(
        select(func.coalesce(func.sum(Deal.amount), 0)).where(Deal.stage.in_(open_stages))
    )
    open_value_str = str(open_value) if open_value is not None else "0.00"

    deal_by_stage = {s: 0 for s in ("qualified", "proposal", "negotiation", "won", "lost")}
    for stage, count in db.execute(
        select(Deal.stage, func.count()).group_by(Deal.stage)
    ).all():
        if stage in deal_by_stage:
            deal_by_stage[stage] = count

    # Tasks
    task_total = db.scalar(select(func.count()).select_from(Task)) or 0
    pending_count = db.scalar(
        select(func.count()).select_from(Task).where(Task.status == "pending")
    ) or 0
    done_count = db.scalar(
        select(func.count()).select_from(Task).where(Task.status == "done")
    ) or 0
    overdue_count = db.scalar(
        select(func.count())
        .select_from(Task)
        .where(Task.status == "pending", Task.due_date.is_not(None), Task.due_date < date.today())
    ) or 0

    # Recent activity (last 8 interactions)
    recent_interactions = db.scalars(
        select(Interaction)
        .options(joinedload(Interaction.customer))
        .order_by(Interaction.occurred_at.desc(), Interaction.id.desc())
        .limit(8)
    ).all()
    recent_activity = [
        {
            "id": i.id,
            "customer_id": i.customer_id,
            "customer_name": i.customer.name if i.customer else None,
            "interaction_type": i.interaction_type,
            "summary": i.summary,
            "occurred_at": i.occurred_at,
        }
        for i in recent_interactions
    ]

    # Recent deals (last 5)
    recent_deals_rows = db.scalars(
        select(Deal)
        .options(joinedload(Deal.customer))
        .order_by(Deal.created_at.desc(), Deal.id.desc())
        .limit(5)
    ).all()
    recent_deals = [
        {
            "id": d.id,
            "title": d.title,
            "amount": str(d.amount),
            "stage": d.stage,
            "customer_name": d.customer.name if d.customer else None,
            "created_at": d.created_at,
        }
        for d in recent_deals_rows
    ]

    return DashboardSummary(
        customers={"total": customer_total, "by_status": customer_by_status},
        deals={
            "total": deal_total,
            "open_count": open_count,
            "won_count": won_count,
            "lost_count": lost_count,
            "open_value": open_value_str,
            "by_stage": deal_by_stage,
        },
        tasks={
            "total": task_total,
            "pending": pending_count,
            "done": done_count,
            "overdue": overdue_count,
        },
        recent_activity=recent_activity,
        recent_deals=recent_deals,
    )


@router.get("/summary", response_model=DashboardSummary)
def get_dashboard_summary(db: DbSession) -> DashboardSummary:
    return _build_summary(db)