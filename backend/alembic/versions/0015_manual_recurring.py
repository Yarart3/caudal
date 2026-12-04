"""manual_recurring: recurring payments added by hand (phase R, step R.6o)

Revision ID: 0015
Revises: 0014
Create Date: 2026-12-05 12:00:00+01:00

- manual_recurring: pagos recurrentes apuntados a mano (nombre, importe, mensual o anual,
  primer cobro, cuenta y categoría opcionales). Se suman a los detectados en «Pagos recurrentes».
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0015"
down_revision: str | None = "0014"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "manual_recurring",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=80), nullable=False),
        sa.Column("amount", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("frequency", sa.String(length=10), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("account_id", sa.Integer(), nullable=True),
        sa.Column("category_id", sa.Integer(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("amount > 0", name=op.f("ck_manual_recurring_amount")),
        sa.CheckConstraint(
            "frequency IN ('monthly', 'annual')", name=op.f("ck_manual_recurring_frequency")
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_manual_recurring_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["account_id"],
            ["accounts.id"],
            name=op.f("fk_manual_recurring_account_id_accounts"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["category_id"],
            ["categories.id"],
            name=op.f("fk_manual_recurring_category_id_categories"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_manual_recurring")),
    )
    op.create_index(
        op.f("ix_manual_recurring_user_id"), "manual_recurring", ["user_id"], unique=False
    )
    op.create_index(
        op.f("ix_manual_recurring_account_id"), "manual_recurring", ["account_id"], unique=False
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_manual_recurring_account_id"), table_name="manual_recurring")
    op.drop_index(op.f("ix_manual_recurring_user_id"), table_name="manual_recurring")
    op.drop_table("manual_recurring")
