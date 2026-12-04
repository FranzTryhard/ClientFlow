from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

CustomerStatus = Literal["lead", "active", "inactive"]


def _strip_optional(value: str | None) -> str | None:
    if value is None:
        return None
    stripped = value.strip()
    return stripped or None


class CustomerBase(BaseModel):
    """Shared validated fields for customer payloads."""

    name: str = Field(..., min_length=1, max_length=200)
    email: EmailStr
    phone: str | None = Field(default=None, max_length=50)
    company: str | None = Field(default=None, max_length=200)
    status: CustomerStatus = "lead"
    notes: str | None = Field(default=None, max_length=2000)

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Name must not be blank.")
        return stripped

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()

    @field_validator("phone", "company", "notes")
    @classmethod
    def clean_optional_strings(cls, value: str | None) -> str | None:
        return _strip_optional(value)


class CustomerCreate(CustomerBase):
    """Payload to create a new customer."""


class CustomerUpdate(BaseModel):
    """Payload for partial customer updates."""

    name: str | None = Field(default=None, min_length=1, max_length=200)
    email: EmailStr | None = None
    phone: str | None = Field(default=None, max_length=50)
    company: str | None = Field(default=None, max_length=200)
    status: CustomerStatus | None = None
    notes: str | None = Field(default=None, max_length=2000)

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if not stripped:
            raise ValueError("Name must not be blank.")
        return stripped

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr | None) -> str | None:
        if value is None:
            return None
        return str(value).strip().lower()

    @field_validator("phone", "company", "notes")
    @classmethod
    def clean_optional_strings(cls, value: str | None) -> str | None:
        return _strip_optional(value)


class CustomerRead(BaseModel):
    """Serialized customer returned by the API."""

    id: int
    name: str
    email: str
    phone: str | None
    company: str | None
    status: CustomerStatus
    notes: str | None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CustomerListResponse(BaseModel):
    """Paginated list of customers."""

    items: list[CustomerRead]
    total: int
    limit: int
    offset: int


InteractionType = Literal["note", "call", "email", "meeting"]


class InteractionCreate(BaseModel):
    """Payload to log a new customer interaction."""

    interaction_type: InteractionType = "note"
    summary: str = Field(..., min_length=1, max_length=200)
    details: str | None = Field(default=None, max_length=4000)
    occurred_at: datetime | None = None

    @field_validator("summary")
    @classmethod
    def strip_summary(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Summary must not be blank.")
        return stripped

    @field_validator("details")
    @classmethod
    def clean_details(cls, value: str | None) -> str | None:
        return _strip_optional(value)


class InteractionRead(BaseModel):
    """Serialized interaction returned by the API."""

    id: int
    customer_id: int
    interaction_type: InteractionType
    summary: str
    details: str | None
    occurred_at: datetime
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class InteractionListResponse(BaseModel):
    """Paginated list of interactions for a customer."""

    items: list[InteractionRead]
    total: int
    limit: int
    offset: int
