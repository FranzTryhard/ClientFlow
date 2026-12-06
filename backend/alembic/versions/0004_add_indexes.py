"""add indexes for search and filter performance

Revision ID: 0004
Revises: 0003
Create Date: 2026-12-06
"""

from alembic import op

revision = "0005_add_indexes"
down_revision = "0004_create_tasks"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_index("ix_customers_status", "customers", ["status"], if_not_exists=True)
    op.create_index("ix_customers_email", "customers", ["email"], if_not_exists=True)
    op.create_index("ix_customers_name", "customers", ["name"], if_not_exists=True)
    op.create_index("ix_deals_customer_id", "deals", ["customer_id"], if_not_exists=True)
    op.create_index("ix_deals_stage", "deals", ["stage"], if_not_exists=True)
    op.create_index("ix_deals_expected_close_date", "deals", ["expected_close_date"], if_not_exists=True)
    op.create_index("ix_tasks_customer_id", "tasks", ["customer_id"], if_not_exists=True)
    op.create_index("ix_tasks_deal_id", "tasks", ["deal_id"], if_not_exists=True)
    op.create_index("ix_tasks_status", "tasks", ["status"], if_not_exists=True)
    op.create_index("ix_tasks_due_date", "tasks", ["due_date"], if_not_exists=True)
    op.create_index("ix_interactions_customer_id", "interactions", ["customer_id"], if_not_exists=True)
    op.create_index("ix_interactions_type", "interactions", ["interaction_type"], if_not_exists=True)
    pass


def downgrade() -> None:
    pass
    op.drop_index("ix_interactions_type", table_name="interactions")
    op.drop_index("ix_interactions_customer_id", table_name="interactions")
    op.drop_index("ix_tasks_due_date", table_name="tasks")
    op.drop_index("ix_tasks_status", table_name="tasks")
    op.drop_index("ix_tasks_deal_id", table_name="tasks")
    op.drop_index("ix_tasks_customer_id", table_name="tasks")
    op.drop_index("ix_deals_expected_close_date", table_name="deals")
    op.drop_index("ix_deals_stage", table_name="deals")
    op.drop_index("ix_deals_customer_id", table_name="deals")
    op.drop_index("ix_customers_name", table_name="customers")
    op.drop_index("ix_customers_email", table_name="customers")
    op.drop_index("ix_customers_status", table_name="customers")