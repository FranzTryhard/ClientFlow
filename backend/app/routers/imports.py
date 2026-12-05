import csv
import io
from typing import Annotated

from fastapi import APIRouter, Depends, File, UploadFile
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Customer
from app.schemas import CustomerCreate

router = APIRouter(prefix="/api/v1/import", tags=["import"])

DbSession = Annotated[Session, Depends(get_db)]


@router.post("/customers")
async def import_customers(
    db: DbSession, file: UploadFile = File(...),  # noqa: B008
) -> dict:
    content = await file.read()
    text = content.decode("utf-8-sig")
    reader = csv.DictReader(io.StringIO(text))
    created = 0
    errors = []
    for row in reader:
        try:
            payload = CustomerCreate(
                name=row.get("name", "").strip(),
                email=row.get("email", "").strip() or None,
                company=row.get("company", "").strip() or None,
                phone=row.get("phone", "").strip() or None,
                status=row.get("status", "active").strip() or "active",
                notes=row.get("notes", "").strip() or None,
            )
            db.add(Customer(**payload.model_dump()))
            created += 1
        except Exception as exc:  # noqa: BLE001
            errors.append(str(exc))
    db.commit()
    return {"created": created, "errors": errors}