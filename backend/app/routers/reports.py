from datetime import UTC, date, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select, text as sa_text
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Customer, Deal, Task

router = APIRouter(prefix="/api/v1/reports", tags=["reports"])

DbSession = Annotated[Session, Depends(get_db)]


@router.get("/pipeline")
def pipeline_report(db: DbSession) -> dict:
    rows = db.execute(
        select(Deal.stage, func.count(Deal.id), func.coalesce(func.sum(Deal.amount), 0))
        .group_by(Deal.stage)
    ).all()
    stages = []
    total_count = 0
    total_amount = 0.0
    for stage, count, amount in rows:
        stages.append({"stage": stage, "count": count, "total_amount": float(amount)})
        total_count += count
        total_amount += float(amount)
    return {"stages": stages, "total_count": total_count, "total_amount": total_amount}


@router.get("/conversion")
def conversion_report(db: DbSession) -> dict:
    total = db.scalar(select(func.count()).select_from(Deal)) or 0
    won = db.scalar(select(func.count()).select_from(Deal).where(Deal.stage == "won")) or 0
    lost = db.scalar(select(func.count()).select_from(Deal).where(Deal.stage == "lost")) or 0
    decided = won + lost
    win_rate = (won / decided) if decided else 0.0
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

    rows = db.execute(
        select(
            func.date_trunc(sa_text("'month'"), Deal.expected_close_date).label("month"),
            func.coalesce(func.sum(Deal.amount), 0),
        )
        .where(Deal.stage == "won")
        .where(Deal.expected_close_date.is_not(None))
        .where(Deal.expected_close_date >= since)
        .group_by(func.date_trunc(sa_text("'month'"), Deal.expected_close_date))
        .order_by(func.date_trunc(sa_text("'month'"), Deal.expected_close_date))
    ).all()
    items = []
    for r in rows:
        month_val = r[0]
        month_str = (month_val.date() if hasattr(month_val, "date") else month_val).isoformat()[:7]
        items.append({"month": month_str, "amount": float(r[1])})
    return {"months": months, "since": since.isoformat(), "items": items}


@router.get("/tasks")
def tasks_report(db: DbSession) -> dict:
    total = db.scalar(select(func.count()).select_from(Task)) or 0
    pending = db.scalar(select(func.count()).select_from(Task).where(Task.status == "pending")) or 0
    done = db.scalar(select(func.count()).select_from(Task).where(Task.status == "done")) or 0
    today = datetime.now(UTC).date()
    overdue = db.scalar(
        select(func.count())
        .select_from(Task)
        .where(Task.status == "pending")
        .where(Task.due_date.is_not(None))
        .where(Task.due_date < today)
    ) or 0
    week_end = today + timedelta(days=7)
    due_this_week = db.scalar(
        select(func.count())
        .select_from(Task)
        .where(Task.status == "pending")
        .where(Task.due_date.is_not(None))
        .where(Task.due_date >= today)
        .where(Task.due_date <= week_end)
    ) or 0
    return {
        "total": total,
        "pending": pending,
        "done": done,
        "overdue": overdue,
        "due_this_week": due_this_week,
    }


@router.get("/customers")
def customers_report(db: DbSession) -> dict:
    rows = db.execute(
        select(Customer.status, func.count(Customer.id)).group_by(Customer.status)
    ).all()
    by_status = {r[0]: r[1] for r in rows}
    total = db.scalar(select(func.count()).select_from(Customer)) or 0
    return {"total": total, "by_status": by_status}
