"""recurring_hidden: detected recurring payments the user hid or replaced (phase R, step R.6o)

Revision ID: 0016
Revises: 0015
Create Date: 2026-12-05 18:00:00+01:00

- recurring_hidden: conceptos normalizados de pagos recurrentes detectados que ya no se enseñan
  (el usuario los quitó o los cambió por uno apuntado a mano).
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0016"
down_revision: str | None = "0015"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "recurring_hidden",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("key", sa.String(length=255), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_recurring_hidden_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_recurring_hidden")),
        sa.UniqueConstraint("user_id", "key", name=op.f("uq_recurring_hidden_user_id_key")),
    )
    op.create_index(
        op.f("ix_recurring_hidden_user_id"), "recurring_hidden", ["user_id"], unique=False
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_recurring_hidden_user_id"), table_name="recurring_hidden")
    op.drop_table("recurring_hidden")
