"""interest_rates and interest_adjustments: estimated daily interest (phase R, step R.6o)

Revision ID: 0014
Revises: 0013
Create Date: 2026-12-04 23:00:00+01:00

- interest_rates: interés anual de una cuenta (en %) desde una fecha.
- interest_adjustments: saldo real de una cuenta un día, para ajustar los intereses estimados.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0014"
down_revision: str | None = "0013"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "interest_rates",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("account_id", sa.Integer(), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("rate", sa.Numeric(precision=6, scale=3), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("rate >= 0 AND rate <= 50", name=op.f("ck_interest_rates_rate")),
        sa.ForeignKeyConstraint(
            ["account_id"],
            ["accounts.id"],
            name=op.f("fk_interest_rates_account_id_accounts"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_interest_rates")),
        sa.UniqueConstraint(
            "account_id", "start_date", name=op.f("uq_interest_rates_account_id_start_date")
        ),
    )
    op.create_index(
        op.f("ix_interest_rates_account_id"), "interest_rates", ["account_id"], unique=False
    )
    op.create_table(
        "interest_adjustments",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("account_id", sa.Integer(), nullable=False),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("real_balance", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["account_id"],
            ["accounts.id"],
            name=op.f("fk_interest_adjustments_account_id_accounts"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_interest_adjustments")),
        sa.UniqueConstraint(
            "account_id", "date", name=op.f("uq_interest_adjustments_account_id_date")
        ),
    )
    op.create_index(
        op.f("ix_interest_adjustments_account_id"),
        "interest_adjustments",
        ["account_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_interest_adjustments_account_id"), table_name="interest_adjustments")
    op.drop_table("interest_adjustments")
    op.drop_index(op.f("ix_interest_rates_account_id"), table_name="interest_rates")
    op.drop_table("interest_rates")
