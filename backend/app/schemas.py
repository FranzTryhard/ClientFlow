from datetime import date, datetime
from decimal import Decimal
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
    has_more: bool = False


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
    has_more: bool = False


DealStage = Literal["qualified", "proposal", "negotiation", "won", "lost"]


class DealCustomerSummary(BaseModel):
    """Lightweight customer info embedded in deal responses."""

    id: int
    name: str
    email: str
    company: str | None

    model_config = ConfigDict(from_attributes=True)


class DealCreate(BaseModel):
    """Payload to create a new deal linked to a customer."""

    customer_id: int = Field(..., ge=1)
    title: str = Field(..., min_length=1, max_length=200)
    amount: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=12, decimal_places=2)
    stage: DealStage = "qualified"
    expected_close_date: date | None = None
    notes: str | None = Field(default=None, max_length=4000)

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Title must not be blank.")
        return stripped

    @field_validator("notes")
    @classmethod
    def clean_notes(cls, value: str | None) -> str | None:
        return _strip_optional(value)


class DealUpdate(BaseModel):
    """Payload for partial deal updates."""

    customer_id: int | None = Field(default=None, ge=1)
    title: str | None = Field(default=None, min_length=1, max_length=200)
    amount: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    stage: DealStage | None = None
    expected_close_date: date | None = None
    notes: str | None = Field(default=None, max_length=4000)

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if not stripped:
            raise ValueError("Title must not be blank.")
        return stripped

    @field_validator("notes")
    @classmethod
    def clean_notes(cls, value: str | None) -> str | None:
        return _strip_optional(value)


class DealRead(BaseModel):
    """Serialized deal returned by the API."""

    id: int
    customer_id: int
    title: str
    amount: str
    stage: DealStage

    @field_validator("amount", mode="before")
    @classmethod
    def _amount_to_str(cls, value) -> str:
        return str(value)
    expected_close_date: date | None
    notes: str | None
    created_at: datetime
    updated_at: datetime
    customer: DealCustomerSummary

    model_config = ConfigDict(from_attributes=True)


class DealListResponse(BaseModel):
    """Paginated list of deals."""

    items: list[DealRead]
    total: int
    limit: int
    offset: int
    has_more: bool = False


TaskStatus = Literal["pending", "done"]


class TaskCustomerSummary(BaseModel):
    """Lightweight customer info embedded in task responses."""

    id: int
    name: str
    email: str
    company: str | None

    model_config = ConfigDict(from_attributes=True)


class TaskDealSummary(BaseModel):
    """Lightweight deal info embedded in task responses."""

    id: int
    title: str
    stage: DealStage

    model_config = ConfigDict(from_attributes=True)


class TaskCreate(BaseModel):
    """Payload to create a new task."""

    title: str = Field(..., min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=4000)
    due_date: date | None = None
    status: TaskStatus = "pending"
    customer_id: int | None = Field(default=None, ge=1)
    deal_id: int | None = Field(default=None, ge=1)

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Title must not be blank.")
        return stripped

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: str | None) -> str | None:
        return _strip_optional(value)


class TaskUpdate(BaseModel):
    """Payload for partial task updates."""

    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=4000)
    due_date: date | None = None
    status: TaskStatus | None = None
    customer_id: int | None = Field(default=None, ge=1)
    deal_id: int | None = Field(default=None, ge=1)

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if not stripped:
            raise ValueError("Title must not be blank.")
        return stripped

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: str | None) -> str | None:
        return _strip_optional(value)


class TaskRead(BaseModel):
    """Serialized task returned by the API."""

    id: int
    title: str
    description: str | None
    due_date: date | None
    status: TaskStatus
    customer_id: int | None
    deal_id: int | None
    created_at: datetime
    updated_at: datetime
    customer: TaskCustomerSummary | None = None
    deal: TaskDealSummary | None = None

    model_config = ConfigDict(from_attributes=True)


class TaskListResponse(BaseModel):
    """Paginated list of tasks."""

    items: list[TaskRead]
    total: int
    limit: int
    offset: int
    has_more: bool = False


class DashboardRecentActivity(BaseModel):
    """Lightweight recent interaction entry for the dashboard."""

    id: int
    customer_id: int
    customer_name: str | None
    interaction_type: str
    summary: str
    occurred_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DashboardRecentDeal(BaseModel):
    """Lightweight recent deal entry for the dashboard."""

    id: int
    title: str
    amount: str
    stage: DealStage
    customer_name: str | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DashboardSummary(BaseModel):
    """Aggregated metrics for the CRM dashboard."""

    customers: dict
    deals: dict
    tasks: dict
    recent_activity: list[DashboardRecentActivity]
    recent_deals: list[DashboardRecentDeal]


class SearchResults(BaseModel):
    """Cross-entity search results."""
    query: str
    customers: list[CustomerRead]
    deals: list[DealRead]
    tasks: list[TaskRead]


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    name: str = Field(..., min_length=1, max_length=200)
    role: Literal["admin", "member"] = "member"

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Name must not be blank.")
        return stripped


class UserRead(BaseModel):
    id: int
    email: str
    name: str
    role: Literal["admin", "member"]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserRead


class LoginRequest(BaseModel):
    email: EmailStr
    password: str

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value: EmailStr) -> str:
        return str(value).strip().lower()


class ActivityRead(BaseModel):
    id: int
    entity_type: str
    entity_id: int
    action: str
    actor: str | None
    details: str | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ActivityListResponse(BaseModel):
    items: list[ActivityRead]
    total: int
    limit: int
    offset: int
    has_more: bool = False


class AttachmentRead(BaseModel):
    id: int
    entity_type: str
    entity_id: int
    filename: str
    content_type: str | None
    size_bytes: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class SavedViewCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    entity_type: Literal["customers", "deals", "tasks"]
    filters: dict = Field(default_factory=dict)
    sort: str | None = None

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Name must not be blank.")
        return stripped


class SavedViewRead(BaseModel):
    id: int
    name: str
    entity_type: str
    filters: dict
    sort: str | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
