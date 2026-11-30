"""Ganancias realizadas por año (Fase 5, paso 5.8). Solo informativo: no es la declaración.

- Cada venta se calcula con **FIFO por producto** (las participaciones más antiguas se venden
  primero), juntando las cuentas: así lo hace también la renta en España con valores
  homogéneos. Es el mismo FIFO de la pestaña Inversiones (`calc.fifo`).
- Ganancia de una venta = lo que entró (comisiones ya descontadas) − el coste FIFO de lo vendido
  (comisiones de compra incluidas). Cuenta el año de la **venta**.
- Además, por año: dividendos cobrados y comisiones sueltas.
- No aplica reglas fiscales como la de los dos meses (pérdidas con recompra): por eso es
  informativo. Las cifras salen en euros (`amount_eur`).

No necesita precios: solo operaciones. Con `long_term_only`, solo los productos «a largo plazo».
"""

from collections import defaultdict
from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.investments.calc import ZERO, Op, cents, fifo
from app.models import Account, InvestmentOperation, Product


@dataclass(frozen=True)
class RealizedSale:
    date: date
    product_id: int
    product_name: str
    shares: Decimal
    proceeds: Decimal
    cost: Decimal
    gain: Decimal


@dataclass
class RealizedYear:
    year: int
    gains: Decimal = ZERO  # suma de las ventas con ganancia
    losses: Decimal = ZERO  # suma de las ventas con pérdida (negativa)
    dividends: Decimal = ZERO
    fees: Decimal = ZERO
    sales: list[RealizedSale] = field(default_factory=list)

    @property
    def net(self) -> Decimal:
        """Resultado de las ventas: ganancias + pérdidas."""
        return self.gains + self.losses


def realized_by_year(db: Session, user_id: int, long_term_only: bool = False) -> list[RealizedYear]:
    """Años con alguna venta, dividendo o comisión, del más reciente al más antiguo."""
    query = select(Product).where(Product.user_id == user_id)
    if long_term_only:
        query = query.where(Product.long_term.is_(True))
    products = {p.id: p for p in db.scalars(query)}
    rows = db.scalars(
        select(InvestmentOperation)
        .join(Account, Account.id == InvestmentOperation.account_id)
        .where(
            Account.user_id == user_id,
            InvestmentOperation.product_id.in_(products or [0]),
        )
    )
    ops_by_product: dict[int, list[Op]] = defaultdict(list)
    for operation in rows:
        ops_by_product[operation.product_id].append(
            Op(operation.date, operation.kind, operation.shares, operation.amount_eur, operation.id)
        )

    years: dict[int, RealizedYear] = {}

    def year_of(day: date) -> RealizedYear:
        return years.setdefault(day.year, RealizedYear(day.year))

    for product_id, ops in ops_by_product.items():
        for sale in fifo(ops).sales:
            gain = cents(sale.gain)
            target = year_of(sale.date)
            target.sales.append(
                RealizedSale(
                    date=sale.date,
                    product_id=product_id,
                    product_name=products[product_id].name,
                    shares=sale.shares,
                    proceeds=cents(sale.proceeds),
                    cost=cents(sale.cost),
                    gain=gain,
                )
            )
            if gain >= 0:
                target.gains += gain
            else:
                target.losses += gain
        for op in ops:
            if op.kind == "dividend":
                year_of(op.date).dividends += op.amount
            elif op.kind == "fee":
                year_of(op.date).fees += op.amount

    result = sorted(years.values(), key=lambda y: -y.year)
    for year in result:
        year.gains = cents(year.gains)
        year.losses = cents(year.losses)
        year.dividends = cents(year.dividends)
        year.fees = cents(year.fees)
        year.sales.sort(key=lambda s: (s.date, s.product_name.lower()))
    return result
