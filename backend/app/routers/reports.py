from collections import defaultdict
from datetime import UTC, date, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Customer, Deal, Task

router = APIRouter(prefix="/api/v1/reports", tags=["reports"])

DbSession = Annotated[Session, Depends(get_db)]


@router.get("/pipeline")
def pipeline_report(db: DbSession) -> dict:
    rows = db.execute(
        select(Deal.stage, func.count(), func.coalesce(func.sum(Deal.amount), 0))
        .group_by(Deal.stage)
        .order_by(Deal.stage)
    ).all()
    stages = [{"stage": r[0], "count": r[1], "total_amount": float(r[2])} for r in rows]
    total_count = sum(s["count"] for s in stages)
    total_amount = sum(s["total_amount"] for s in stages)
    return {"stages": stages, "total_count": total_count, "total_amount": total_amount}


@router.get("/conversion")
def conversion_report(db: DbSession) -> dict:
    total = db.scalar(select(func.count()).select_from(Deal)) or 0
    won = db.scalar(select(func.count()).select_from(Deal).where(Deal.stage == "won")) or 0
    lost = db.scalar(select(func.count()).select_from(Deal).where(Deal.stage == "lost")) or 0
    win_rate = won / total if total else 0.0
    return {"total": total, "won": won, "lost": lost, "win_rate": win_rate}


@router.get("/revenue-by-month")
def revenue_by_month(
    db: DbSession,
    months: Annotated[int, Query(ge=1, le=24)] = 12,
) -> dict:
    since = datetime.now(UTC).date().replace(day=1)
    for _ in range(months - 1):
        y, m = since.year, since.month
        if m == 1:
            since = date(y - 1, 12, 1)
        else:
            since = date(y, m - 1, 1)

    deals = db.scalars(
        select(Deal).where(Deal.stage == "won").where(Deal.expected_close_date.is_not(None)).where(Deal.expected_close_date >= since)
    ).all()
    buckets = defaultdict(float)
    for d in deals:
        buckets[d.expected_close_date.strftime("%Y-%m")] += float(d.amount)
    items = [{"month": k, "amount": v} for k, v in sorted(buckets.items())]
    return {"months": months, "since": since.isoformat(), "items": items}


@router.get("/tasks")
def tasks_report(db: DbSession) -> dict:
    total = db.scalar(select(func.count()).select_from(Task)) or 0
    pending = db.scalar(select(func.count()).select_from(Task).where(Task.status == "pending")) or 0
    done = db.scalar(select(func.count()).select_from(Task).where(Task.status == "done")) or 0
    overdue = db.scalar(
        select(func.count()).select_from(Task).where(Task.status == "pending").where(Task.due_date < date.today())
    ) or 0
    due_this_week = db.scalar(
        select(func.count()).select_from(Task).where(Task.status == "pending").where(Task.due_date >= date.today()).where(Task.due_date <= date.today() + timedelta(days=7))
    ) or 0
    return {"total": total, "pending": pending, "done": done, "overdue": overdue, "due_this_week": due_this_week}


@router.get("/customers")
def customers_report(db: DbSession) -> dict:
    rows = db.execute(
        select(Customer.status, func.count()).group_by(Customer.status)
    ).all()
    by_status = {r[0].value if hasattr(r[0], "value") else str(r[0]): r[1] for r in rows}
    total = db.scalar(select(func.count()).select_from(Customer)) or 0
    return {"by_status": by_status, "total": total}
