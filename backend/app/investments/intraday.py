"""Gráfico de Inversiones dentro del día y de la semana (R.6g), como lo enseñan los brokers.

- **Día:** un punto cada 10 minutos del último día con mercado (Yahoo da 5 minutos: se toma el
  último precio de cada tramo de 10). En fin de semana o festivo, el último día con bolsa.
- **Semana:** un punto cada hora de los últimos 5 días con mercado.

En cada punto, lo ganado desde el cierre de antes del periodo, sin contar lo aportado:
`ganancia(t) = V(t) − V_inicio − Σ flujos (inicio, día de t]`, con
`V(t) = Σ participaciones del producto ese día × precio en ese momento (en euros)`.
Es la misma fórmula que el gráfico diario (`calc.period_result`), con más puntos.

Privacidad: a Yahoo solo se le pide el símbolo de cada producto (CLAUDE.md §10.4). Las
respuestas se guardan unos minutos en memoria, nunca en la base de datos.
"""

import threading
import time
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.investments.calc import ZERO, cents
from app.investments.operations import TZ
from app.investments.portfolio import Market
from app.models import Account, InvestmentOperation, Product
from app.prices.service import normalize_currency
from app.prices.yahoo import Intraday, YahooClient, YahooError

# periodo → (lo que se pide a Yahoo, tamaño del tramo en segundos)
REQUESTS = {"day": (("5d", "5m"), 600), "week": (("5d", "60m"), 3600)}
CACHE_SECONDS = 300
_cache: dict[tuple[str, str, str], tuple[float, Intraday]] = {}
_cache_lock = threading.Lock()


def clear_cache() -> None:
    with _cache_lock:
        _cache.clear()


def _fetch(client: YahooClient, symbol: str, range_: str, interval: str) -> Intraday:
    key = (symbol, range_, interval)
    now = time.monotonic()
    with _cache_lock:
        hit = _cache.get(key)
        if hit and hit[0] > now:
            return hit[1]
    data = client.intraday(symbol, range_, interval)
    with _cache_lock:
        _cache[key] = (now + CACHE_SECONDS, data)
    return data


@dataclass
class IntradayResult:
    start: date  # día cuyo cierre es el punto de partida
    points: list[tuple[datetime, Decimal]]  # (momento, ganancia acumulada)
    gain: Decimal
    gain_pct: Decimal | None
    missing: list[str] = field(default_factory=list)  # productos sin cotización de hoy
    values: list[Decimal] = field(default_factory=list)  # valor de la cartera en cada punto


def _flow(kind: str, amount: Decimal) -> Decimal:
    """Dinero que entra en la cartera (mismo convenio que `calc.DayValue`)."""
    return amount if kind in ("buy", "fee") else -amount


def intraday_result(
    db: Session,
    client: YahooClient,
    user_id: int,
    period: str,
    account_id: int | None = None,
    long_term_only: bool = False,
) -> IntradayResult | None:
    """None si no hay operaciones."""
    (range_, interval), step = REQUESTS[period]
    query = (
        select(InvestmentOperation, Product)
        .join(Account, Account.id == InvestmentOperation.account_id)
        .join(Product, Product.id == InvestmentOperation.product_id)
        .where(Account.user_id == user_id)
    )
    if account_id is not None:
        query = query.where(InvestmentOperation.account_id == account_id)
    if long_term_only:
        query = query.where(Product.long_term.is_(True))
    rows = db.execute(query).all()
    if not rows:
        return None

    products: dict[int, Product] = {}
    changes: dict[int, list[tuple[date, Decimal]]] = defaultdict(list)  # participaciones
    flows: list[tuple[date, Decimal]] = []
    for operation, product in rows:
        products[product.id] = product
        if operation.kind == "buy":
            changes[product.id].append((operation.date, operation.shares))
        elif operation.kind == "sell":
            changes[product.id].append((operation.date, -operation.shares))
        flows.append((operation.date, _flow(operation.kind, operation.amount_eur)))

    def shares_on(pid: int, day: date) -> Decimal:
        return sum((s for d, s in changes[pid] if d <= day), ZERO)

    market = Market(db, list(products.values()))
    quoted = [p for p in products.values() if p.price_source != "manual" and p.source_id]

    # Cotizaciones, en paralelo (como mucho 4 a la vez)
    data: dict[int, Intraday] = {}
    missing: list[str] = []

    def load(product: Product):
        try:
            return product, _fetch(client, product.source_id, range_, interval)
        except YahooError:
            return product, None

    with ThreadPoolExecutor(max_workers=4) as pool:
        for product, result in pool.map(load, quoted):
            if result is None:
                missing.append(product.name)
            else:
                data[product.id] = result

    # Ventana: el último día con bolsa (sin contar la cripto, que no cierra) o los 5 días
    def local_day(moment: datetime) -> date:
        return moment.astimezone(TZ).date()

    all_days = {local_day(m) for d in data.values() for m, _ in d.points}
    market_days = {
        local_day(m)
        for pid, d in data.items()
        if products[pid].kind != "crypto"
        for m, _ in d.points
    }
    today = datetime.now(TZ).date()
    if period == "day":
        target = max(market_days or all_days or {today})
        first_day = target
    else:
        target = max(all_days or {today})
        first_day = min(market_days or all_days or {target})
    start = first_day - timedelta(days=1)

    def in_window(moment: datetime) -> bool:
        return first_day <= local_day(moment) <= target

    # Precio de partida y puntos de la ventana de cada producto
    base: dict[int, Decimal | None] = {}
    window: dict[int, list[tuple[float, Decimal]]] = {}
    for pid, d in data.items():
        # Como en los precios diarios: 2751,5 GBp → 27,515 GBP, que sí tiene tipo de cambio
        def eur(price: Decimal, day: date, d: Intraday = d) -> Decimal | None:
            currency, major = normalize_currency(d.currency, price)
            return market.to_eur(major, currency, day)

        before = [price for moment, price in d.points if local_day(moment) < first_day]
        base_price = before[-1] if before else d.previous_close
        base[pid] = None if base_price is None else eur(base_price, start)
        converted = (
            (moment.timestamp(), eur(price, local_day(moment)))
            for moment, price in d.points
            if in_window(moment)
        )
        window[pid] = [(stamp, eur) for stamp, eur in converted if eur is not None]

    def daily_eur(product: Product, day: date) -> Decimal | None:
        """Último cierre diario guardado (para los que Yahoo no ha dado hoy)."""
        if product.price_source == "manual":
            return None
        row = market.last_price(product.id, day)
        return None if row is None else market.to_eur(row.price, row.currency, day)

    for product in products.values():
        if product.id not in base:
            base[product.id] = daily_eur(product, start)

    def manual_value(product: Product, day: date) -> Decimal:
        series = market.manual.get(product.id)
        found = series.at(day) if series else None
        return found if found is not None and shares_on(product.id, day) > 0 else ZERO

    def value_at(stamp: float, day: date) -> Decimal:
        total = ZERO
        for product in products.values():
            if product.price_source == "manual":
                total += manual_value(product, day)
                continue
            shares = shares_on(product.id, day)
            if shares == 0:
                continue
            price = None
            for moment, p in window.get(product.id, ()):
                if moment > stamp:
                    break
                price = p
            if price is None:
                price = base[product.id] if product.id in data else daily_eur(product, day)
            if price is not None:
                total += shares * price
        return total

    start_value = ZERO
    for product in products.values():
        if product.price_source == "manual":
            start_value += manual_value(product, start)
        elif base[product.id] is not None:
            start_value += shares_on(product.id, start) * base[product.id]

    # Tramo → hora del último precio real dentro de él (es la que se enseña)
    last_in: dict[int, float] = {}
    for points_of in window.values():
        for m, _ in points_of:
            bucket = int(m // step) * step
            last_in[bucket] = max(last_in.get(bucket, m), m)
    buckets = sorted(last_in)
    points: list[tuple[datetime, Decimal]] = []
    values: list[Decimal] = []
    if buckets:
        points.append((datetime.fromtimestamp(buckets[0], TZ), ZERO))
        values.append(cents(start_value))
    for bucket in buckets:
        end = bucket + step - 1  # último precio dentro del tramo
        moment = datetime.fromtimestamp(last_in[bucket], TZ)
        day = local_day(datetime.fromtimestamp(bucket, TZ))
        added = sum((amount for d, amount in flows if start < d <= day), ZERO)
        value = value_at(end, day)
        points.append((moment, cents(value - start_value - added)))
        values.append(cents(value))

    gain = points[-1][1] if points else Decimal("0.00")
    inflows = sum((a for d, a in flows if start < d <= target and a > 0), ZERO)
    base_total = start_value + inflows
    return IntradayResult(
        start=start,
        points=points,
        gain=gain,
        gain_pct=gain / base_total if base_total > 0 else None,
        missing=sorted(missing),
        values=values,
    )
