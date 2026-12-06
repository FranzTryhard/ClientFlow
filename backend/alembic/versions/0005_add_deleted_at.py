"""add deleted_at columns for soft delete

Revision ID: 0005
Revises: 0004
Create Date: 2026-12-06
"""

import sqlalchemy as sa

from alembic import op

revision = "0006_add_deleted_at"
down_revision = "0005_add_indexes"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("customers", sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("deals", sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("tasks", sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column("tasks", "deleted_at")
    op.drop_column("deals", "deleted_at")
    op.drop_column("customers", "deleted_at")