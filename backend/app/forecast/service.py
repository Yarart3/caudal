"""Previsión del gasto del mes siguiente al elegido (Fase 5, paso 5.7). No se guarda nada.

Previsión = **recurrentes** que tocan ese mes + **media móvil** del resto del gasto.

1. **Recurrentes** (los de `detect_recurring` al final del mes elegido): cuenta cada uno cuyo
   próximo pago cae en el mes siguiente, con el importe de su último pago. Un anual solo
   cuenta el mes en que toca, no repartido entre 12: se prevé lo que de verdad se va a pagar.
2. **Resto del gasto**: la media de los gastos de los últimos `WINDOW` meses **con
   movimientos** (hasta el elegido, incluido), sin transferencias internas y sin los pagos de
   los recurrentes (ya están en el punto 1; si no, contarían dos veces). Los meses sin ningún
   movimiento no cuentan: serían meses sin importar, no meses sin gasto.
3. Por categoría: la media de cada una + sus recurrentes. Los gastos sin categoría (los Bizum
   por revisar) van a «Sin categoría».

Ojo: si el mes elegido está a medias (el extracto no llega a fin de mes), la media sale baja.
Por eso la pantalla dice en qué meses se basa.
"""

from collections import defaultdict
from dataclasses import dataclass
from datetime import date
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.dashboard.months import add_months, month_end, month_key
from app.models import Account, Category, Transaction
from app.recurring import detect_recurring, group_key
from app.recurring.service import UNCATEGORIZED

WINDOW = 3  # meses de la media móvil
ZERO = Decimal("0.00")
CENTS = Decimal("0.01")


@dataclass
class ForecastRecurring:
    description: str
    amount: Decimal  # en positivo
    date: date  # cuándo se espera
    category_name: str


@dataclass
class ForecastCategory:
    category_id: int | None
    name: str
    color: str
    amount: Decimal  # previsión del mes (media + recurrentes), en positivo


@dataclass
class Forecast:
    month: str  # mes previsto (el siguiente al elegido)
    based_on: list[str]  # meses de la media, del más antiguo al más reciente
    recurring_total: Decimal
    variable_average: Decimal
    total: Decimal
    recurring: list[ForecastRecurring]
    categories: list[ForecastCategory]  # de más a menos


def _months_with_data(db: Session, user_id: int, last: date) -> list[date]:
    """Los WINDOW meses más recientes con algún movimiento (sin internas), hasta `last`."""
    month = func.date_trunc("month", Transaction.date)
    rows = db.scalars(
        select(month)
        .join(Account, Account.id == Transaction.account_id)
        .where(
            Account.user_id == user_id,
            Transaction.is_internal_transfer.is_(False),
            Transaction.date <= month_end(last),
        )
        .group_by(month)
        .order_by(month.desc())
        .limit(WINDOW)
    )
    return sorted(row.date() for row in rows)


def forecast_next_month(db: Session, user_id: int, first_day: date) -> Forecast:
    """Previsión para el mes siguiente a `first_day` (primer día del mes elegido)."""
    target = add_months(first_day, 1)
    target_end = month_end(target)
    categories = {
        cat_id: (name, color or UNCATEGORIZED[1])
        for cat_id, name, color in db.execute(
            select(Category.id, Category.name, Category.color).where(Category.user_id == user_id)
        )
    }
    by_category: dict[int | None, Decimal] = defaultdict(lambda: ZERO)

    # 1. Recurrentes que tocan el mes previsto
    detected = detect_recurring(db, user_id, first_day).items
    recurring_keys = {r.key for r in detected}
    recurring: list[ForecastRecurring] = []
    for item in detected:
        if target <= item.next_date <= target_end:
            recurring.append(
                ForecastRecurring(item.description, item.amount, item.next_date, item.category_name)
            )
            by_category[item.category_id] += item.amount
    recurring.sort(key=lambda r: (r.date, r.description))
    recurring_total = sum((r.amount for r in recurring), ZERO)

    # 2. Media del resto del gasto
    months = _months_with_data(db, user_id, first_day)
    variable_by_category: dict[int | None, Decimal] = defaultdict(lambda: ZERO)
    if months:
        rows = db.execute(
            select(Transaction.description, Transaction.amount, Transaction.category_id)
            .join(Account, Account.id == Transaction.account_id)
            .where(
                Account.user_id == user_id,
                Transaction.is_internal_transfer.is_(False),
                Transaction.amount < 0,
                Transaction.date >= months[0],
                Transaction.date <= month_end(months[-1]),
            )
        )
        for description, amount, category_id in rows:
            if group_key(description) in recurring_keys:
                continue
            variable_by_category[category_id] += -amount
    count = Decimal(len(months)) or Decimal(1)
    variable_average = ZERO
    for category_id, spent in variable_by_category.items():
        average = (spent / count).quantize(CENTS)
        variable_average += average
        by_category[category_id] += average

    result = [
        ForecastCategory(
            category_id=category_id,
            name=categories.get(category_id, UNCATEGORIZED)[0],
            color=categories.get(category_id, UNCATEGORIZED)[1],
            amount=amount.quantize(CENTS),
        )
        for category_id, amount in by_category.items()
        if amount > 0
    ]
    result.sort(key=lambda c: (-c.amount, c.name))
    return Forecast(
        month=month_key(target),
        based_on=[month_key(m) for m in months],
        recurring_total=recurring_total.quantize(CENTS),
        variable_average=variable_average,
        total=(recurring_total + variable_average).quantize(CENTS),
        recurring=recurring,
        categories=result,
    )
