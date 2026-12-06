"""create users table (auth)

Revision ID: 0006
Revises: 0005
Create Date: 2026-12-06
"""

import sqlalchemy as sa
from alembic import op

revision = "0007_add_reset_token"
down_revision = "0006_add_deleted_at"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.BigInteger(), sa.Identity(always=True), nullable=False),
        sa.Column("email", sa.Text(), nullable=False),
        sa.Column("password_hash", sa.Text(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("role", sa.Text(), nullable=False, server_default=sa.text("'member'")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("reset_token", sa.Text(), nullable=True),
        sa.Column("reset_token_expires", sa.DateTime(timezone=True), nullable=True),
        sa.Column("is_verified", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("verification_token", sa.Text(), nullable=True),
        sa.Column("verification_expires", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("email"),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True, if_not_exists=True)
    op.add_column("customers", sa.Column("owner_id", sa.BigInteger(), nullable=True))
    op.create_foreign_key("fk_customers_owner_id", "customers", "users", ["owner_id"], ["id"], ondelete="SET NULL")
    op.add_column("deals", sa.Column("owner_id", sa.BigInteger(), nullable=True))
    op.create_foreign_key("fk_deals_owner_id", "deals", "users", ["owner_id"], ["id"], ondelete="SET NULL")
    op.add_column("tasks", sa.Column("owner_id", sa.BigInteger(), nullable=True))
    op.create_foreign_key("fk_tasks_owner_id", "tasks", "users", ["owner_id"], ["id"], ondelete="SET NULL")


def downgrade() -> None:
    op.drop_table("users")