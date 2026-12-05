import os
import smtplib
from email.message import EmailMessage
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Customer

router = APIRouter(prefix="/api/v1/emails", tags=["emails"])

DbSession = Annotated[Session, Depends(get_db)]


@router.post("/send")
def send_email(
    db: DbSession,
    to: str,
    subject: str,
    body: str,
    customer_id: int | None = None,
) -> dict:
    host = os.getenv("SMTP_HOST")
    if not host:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="SMTP not configured",
        )
    port = int(os.getenv("SMTP_PORT", "587"))
    user = os.getenv("SMTP_USER")
    password = os.getenv("SMTP_PASSWORD")
    sender = os.getenv("SMTP_FROM", user or "noreply@example.com")

    msg = EmailMessage()
    msg["From"] = sender
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(body)

    try:
        with smtplib.SMTP(host, port, timeout=15) as server:
            server.starttls()
            if user and password:
                server.login(user, password)
            server.send_message(msg)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Email send failed: {exc}",
        ) from exc

    if customer_id is not None:
        customer = db.get(Customer, customer_id)
        if customer is not None:
            from app.routers.activities import log_activity

            log_activity(db, "customer", customer_id, "email_sent", details=subject)

    return {"status": "sent", "to": to}
