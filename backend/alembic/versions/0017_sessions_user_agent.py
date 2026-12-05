"""sessions.user_agent: which browser opened each session (phase R, step R.6o)

Revision ID: 0017
Revises: 0016
Create Date: 2026-12-05 21:00:00+01:00

- sessions.user_agent: navegador y sistema de cada sesión, para «Sesiones abiertas» en el
  menú del perfil. Las sesiones de antes quedan sin él («Dispositivo desconocido»).
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0017"
down_revision: str | None = "0016"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("sessions", sa.Column("user_agent", sa.String(length=300), nullable=True))


def downgrade() -> None:
    op.drop_column("sessions", "user_agent")
