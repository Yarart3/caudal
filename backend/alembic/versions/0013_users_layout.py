"""users.layout: which cards each screen shows and in what order (phase R, step R.6m)

Revision ID: 0013
Revises: 0012
Create Date: 2026-12-04 20:00:00+01:00

- users.layout: lo que cada usuario elige en Ajustes → Pantallas (qué tarjetas se ven en
  Patrimonio, Movimientos e Inversiones y en qué orden). NULL = el orden de fábrica.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0013"
down_revision: str | None = "0012"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("users", sa.Column("layout", postgresql.JSONB(), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "layout")
