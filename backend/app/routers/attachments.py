import os
import uuid
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Attachment
from app.routers.activities import log_activity
from app.schemas import AttachmentRead

router = APIRouter(prefix="/api/v1/attachments", tags=["attachments"])

DbSession = Annotated[Session, Depends(get_db)]

UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", "./uploads"))
MAX_SIZE = 10 * 1024 * 1024
ALLOWED = {
    "image/png", "image/jpeg", "image/gif", "image/webp",
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "text/plain", "text/csv",
}


@router.get("", response_model=list[AttachmentRead])
def list_attachments(
    db: DbSession,
    entity_type: Annotated[str, Query()],
    entity_id: Annotated[int, Query()],
) -> list[AttachmentRead]:
    stmt = (
        select(Attachment)
        .where(Attachment.entity_type == entity_type)
        .where(Attachment.entity_id == entity_id)
        .order_by(Attachment.created_at.desc())
    )
    items = list(db.scalars(stmt).all())
    return [AttachmentRead.model_validate(a) for a in items]


@router.post("", response_model=AttachmentRead, status_code=status.HTTP_201_CREATED)
async def upload_attachment(
    db: DbSession,
    entity_type: Annotated[str, Query()],
    entity_id: Annotated[int, Query()],
    file: UploadFile = File(...),  # noqa: B008
) -> AttachmentRead:
    if file.content_type not in ALLOWED:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Unsupported file type",
        )
    data = await file.read()
    if len(data) > MAX_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File too large",
        )
    dest_dir = UPLOAD_DIR / entity_type / str(entity_id)
    dest_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"{uuid.uuid4().hex}_{file.filename}"
    dest_path = dest_dir / stored_name
    dest_path.write_bytes(data)

    attachment = Attachment(
        entity_type=entity_type,
        entity_id=entity_id,
        filename=file.filename or stored_name,
        content_type=file.content_type,
        size_bytes=len(data),
        storage_path=str(dest_path),
    )
    db.add(attachment)
    db.commit()
    db.refresh(attachment)
    log_activity(db, entity_type, entity_id, "attachment_uploaded", details=attachment.filename)
    return AttachmentRead.model_validate(attachment)


@router.get("/{attachment_id}/download")
def download_attachment(attachment_id: int, db: DbSession) -> FileResponse:
    attachment = db.get(Attachment, attachment_id)
    if attachment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Attachment not found")
    path = Path(attachment.storage_path)
    if not path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File missing")
    media = attachment.content_type or "application/octet-stream"
    return FileResponse(path, filename=attachment.filename, media_type=media)


@router.delete("/{attachment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_attachment(attachment_id: int, db: DbSession) -> None:
    attachment = db.get(Attachment, attachment_id)
    if attachment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Attachment not found")
    path = Path(attachment.storage_path)
    if path.exists():
        path.unlink()
    et, eid, name = attachment.entity_type, attachment.entity_id, attachment.filename
    db.delete(attachment)
    db.commit()
    log_activity(db, et, eid, "attachment_deleted", details=name)
