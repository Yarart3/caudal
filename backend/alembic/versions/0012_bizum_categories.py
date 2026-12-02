"""bizum of imagin go to their own categories (phase R, step R.6b)

Revision ID: 0012
Revises: 0011
Create Date: 2026-12-02 22:00:00+01:00

Decisión de Gerard (R.6b): «BIZUM ENVIAT» → «Bizum enviado» (gasto) y «BIZUM REBUT» →
«Bizum recibido» (ingreso), en lugar de dejarlos por revisar. Para los usuarios que ya existen:

- se crea la categoría «Bizum enviado» si no la tienen;
- las dos reglas del sistema de Bizum, si siguen sin categoría, pasan a tenerla (si el usuario
  ya les había puesto una, se respeta);
- los Bizum que estaban **por revisar** se categorizan con esas reglas. Los que se pusieron a
  mano no se tocan.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0012"
down_revision: str | None = "0011"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

SENT = "Bizum enviado"
RECEIVED = "Bizum recibido"
COLOR_SENT = "#5A7FA0"
# (texto de la regla, categoría, tipo, expresión para el concepto en mayúsculas)
RULES = (
    ("BIZUM ENVIAT", SENT, "expense", r"(^|[^A-Z0-9])BIZUM\s+ENVIAT([^A-Z0-9]|$)"),
    ("BIZUM REBUT", RECEIVED, "income", r"(^|[^A-Z0-9])BIZUM\s+REBUT([^A-Z0-9]|$)"),
)


def upgrade() -> None:
    # 1. «Bizum enviado» para quien tiene la regla de Bizum sin categoría y no la tiene ya
    op.execute(
        sa.text(
            """
            INSERT INTO categories (user_id, name, kind, color)
            SELECT DISTINCT r.user_id, :name, 'expense', :color
            FROM rules r
            WHERE r.created_by = 'system' AND r.pattern = 'BIZUM ENVIAT'
              AND r.category_id IS NULL
              AND NOT EXISTS (
                  SELECT 1 FROM categories c WHERE c.user_id = r.user_id AND c.name = :name
              )
            """
        ).bindparams(name=SENT, color=COLOR_SENT)
    )
    for pattern, category, kind, regex in RULES:
        # 2. La regla del sistema, a su categoría (solo si sigue sin categoría)
        op.execute(
            sa.text(
                """
                UPDATE rules r SET category_id = c.id
                FROM categories c
                WHERE r.user_id = c.user_id AND r.created_by = 'system'
                  AND r.pattern = :pattern AND r.category_id IS NULL
                  AND c.name = :category AND c.kind = :kind
                """
            ).bindparams(pattern=pattern, category=category, kind=kind)
        )
        # 3. Los Bizum por revisar, a esa categoría
        op.execute(
            sa.text(
                """
                UPDATE transactions t SET category_id = r.category_id, category_status = 'auto'
                FROM accounts a, rules r
                WHERE t.account_id = a.id AND r.user_id = a.user_id
                  AND r.created_by = 'system' AND r.pattern = :pattern
                  AND r.category_id IS NOT NULL
                  AND t.category_status = 'review' AND NOT t.is_internal_transfer
                  AND upper(t.description) ~ :regex
                """
            ).bindparams(pattern=pattern, regex=regex)
        )


def downgrade() -> None:
    for pattern, _category, _kind, regex in RULES:
        # Los Bizum que categorizó la regla vuelven a por revisar
        op.execute(
            sa.text(
                """
                UPDATE transactions t SET category_id = NULL, category_status = 'review'
                FROM accounts a, rules r
                WHERE t.account_id = a.id AND r.user_id = a.user_id
                  AND r.created_by = 'system' AND r.pattern = :pattern
                  AND t.category_id = r.category_id AND t.category_status = 'auto'
                  AND upper(t.description) ~ :regex
                """
            ).bindparams(pattern=pattern, regex=regex)
        )
        op.execute(
            sa.text(
                "UPDATE rules SET category_id = NULL "
                "WHERE created_by = 'system' AND pattern = :pattern"
            ).bindparams(pattern=pattern)
        )
    # «Bizum enviado» se borra solo si ya no la usa nada
    op.execute(
        sa.text(
            """
            DELETE FROM categories c
            WHERE c.name = :name
              AND NOT EXISTS (SELECT 1 FROM transactions t WHERE t.category_id = c.id)
              AND NOT EXISTS (SELECT 1 FROM rules r WHERE r.category_id = c.id)
            """
        ).bindparams(name=SENT)
    )
