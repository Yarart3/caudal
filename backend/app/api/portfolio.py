"""Cartera del usuario de la sesión (Fase 3, parte 3.4b; la pantalla llega en la 3.5).

- GET /api/investments/summary    indicadores: valor, plusvalías, TIR, aportaciones, TER…
- GET /api/investments/positions  «Mis posiciones»: una fila por producto que aún se tiene
- GET /api/investments/benchmark  «¿Y si todo fuera a un indexado?» (parte 3.4c)
- GET /api/investments/realized   ganancias realizadas por año, con cada venta (Fase 5)
- GET /api/investments/chart      ganado o perdido en un periodo, día a día (R.6g)

Las cifras salen como texto (`"1234.56"`); los porcentajes, en tanto por uno con 6 decimales
(`"0.071234"` = 7,12 %). Cada usuario ve solo lo suyo.

Fase 5: `?long_term=true` en los tres deja solo los productos marcados «a largo plazo».
"""

from datetime import date, datetime, timedelta
from decimal import Decimal
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, PlainSerializer
from sqlalchemy.orm import Session

from app.api.investments import _own_investment_account
from app.api.prices import prices_settings
from app.api.products import yahoo_client
from app.auth.deps import current_user
from app.config import Settings
from app.db import get_db
from app.investments.benchmark import BENCHMARKS, BenchmarkPrices, simulate
from app.investments.calc import cents, period_result
from app.investments.intraday import intraday_result
from app.investments.operations import TZ
from app.investments.portfolio import build, summarize
from app.investments.realized import realized_by_year
from app.models import User
from app.prices.yahoo import YahooClient

router = APIRouter(prefix="/api/investments", tags=["investments"])

# Decimal como texto y sin notación científica (Decimal("0E-8") saldría "0E-8")
Num = Annotated[Decimal, PlainSerializer(lambda v: format(v, "f"), return_type=str)]
RATE = Decimal("0.000001")


def _rate(value: Decimal | None) -> Decimal | None:
    return None if value is None else value.quantize(RATE)


def _price(value: Decimal | None) -> Decimal | None:
    return None if value is None else value.quantize(RATE)


class MonthOut(BaseModel):
    month: str  # "2026-10"
    amount: Num


class YearReturnOut(BaseModel):
    year: int
    return_pct: Num


class SummaryOut(BaseModel):
    has_investments: bool
    as_of: date
    value: Num
    cost: Num
    gain: Num
    gain_pct: Num | None
    realized: Num
    dividends: Num
    dividends_12m: Num
    fees: Num
    xirr: Num | None
    contributed_12m: Num
    contributions: list[MonthOut]
    streak: int
    ter_annual: Num
    year_returns: list[YearReturnOut]
    max_drawdown: Num | None
    missing_prices: list[str]


class PositionOut(BaseModel):
    product_id: int
    name: str
    isin: str | None
    symbol: str | None
    kind: str
    accounts: list[str]
    shares: Num
    average_price: Num | None
    cost: Num
    price: Num | None
    price_currency: str | None
    price_eur: Num | None
    price_date: date | None
    fetched_at: datetime | None
    stale: bool
    value: Num | None
    gain: Num | None
    gain_pct: Num | None
    weight: Num | None
    ter: Num | None


class PositionsOut(BaseModel):
    total_value: Num
    items: list[PositionOut]


@router.get("/summary")
def get_summary(
    long_term: bool = False,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
) -> SummaryOut:
    today = datetime.now(TZ).date()
    portfolio = build(db, user.id, today, long_term_only=long_term)
    s = summarize(portfolio)
    return SummaryOut(
        has_investments=bool(portfolio.ops),
        as_of=today,
        value=s.value,
        cost=s.cost,
        gain=s.gain,
        gain_pct=_rate(s.gain_pct),
        realized=s.realized,
        dividends=s.dividends,
        dividends_12m=s.dividends_12m,
        fees=s.fees,
        xirr=_rate(s.xirr),
        contributed_12m=s.contributed_12m,
        contributions=[MonthOut(month=m, amount=a) for m, a in s.contributions],
        streak=s.streak,
        ter_annual=s.ter_annual,
        year_returns=[YearReturnOut(year=y, return_pct=_rate(r)) for y, r in s.year_returns],
        max_drawdown=_rate(s.max_drawdown),
        missing_prices=s.missing,
    )


@router.get("/positions")
def get_positions(
    long_term: bool = False,
    account_id: int | None = None,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(prices_settings),
) -> PositionsOut:
    """Con `account_id` (R.6h), solo lo de esa cuenta: su FIFO, su coste y su peso."""
    if account_id is not None:
        _own_investment_account(db, user, account_id)  # 404 si no es suya
    now = datetime.now(TZ)
    max_age = timedelta(hours=settings.price_max_age_hours)
    portfolio = build(db, user.id, now.date(), long_term_only=long_term, account_id=account_id)
    total = cents(portfolio.value)
    items = []
    for p in portfolio.positions:
        book, product, price = p.book, p.product, p.price
        manual = product.price_source == "manual"
        items.append(
            PositionOut(
                product_id=product.id,
                name=product.name,
                isin=product.isin,
                symbol=product.source_id,
                kind=product.kind,
                accounts=p.accounts,
                shares=book.shares,
                average_price=_price(book.average_price),
                cost=book.cost,
                price=None if price is None else price.price,
                price_currency=None if price is None else price.currency,
                price_eur=_price(p.price_eur),
                price_date=None if price is None else price.date,
                fetched_at=None if price is None else price.fetched_at,
                # Un manual no se descarga: nunca está «desactualizado»
                stale=not manual and (price is None or now - price.fetched_at > max_age),
                value=p.value,
                gain=p.gain,
                gain_pct=(
                    _rate(p.gain / book.cost) if p.gain is not None and book.cost > 0 else None
                ),
                weight=(_rate(p.value / total) if p.value is not None and total > 0 else None),
                ter=product.ter,
            )
        )
    return PositionsOut(total_value=total, items=items)


class BenchmarkItemOut(BaseModel):
    key: str
    name: str
    symbol: str
    available: bool  # False: faltan cierres del índice para alguna fecha (no se compara)
    value: Num | None
    diff: Num | None  # valor del índice − valor real (positivo: el índice habría ido mejor)
    xirr: Num | None
    price_date: date | None


class BenchmarkOut(BaseModel):
    has_investments: bool
    value: Num  # lo que vale hoy la cartera de verdad
    xirr: Num | None
    items: list[BenchmarkItemOut]


@router.get("/benchmark")
def get_benchmark(
    long_term: bool = False,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
) -> BenchmarkOut:
    today = datetime.now(TZ).date()
    portfolio = build(db, user.id, today, long_term_only=long_term)
    mine = summarize(portfolio)
    items = []
    for bench in BENCHMARKS:
        sim = simulate(portfolio.ops, BenchmarkPrices(db, bench.symbol), today)
        items.append(
            BenchmarkItemOut(
                key=bench.key,
                name=bench.name,
                symbol=bench.symbol,
                available=sim.value is not None,
                value=sim.value,
                diff=None if sim.value is None else sim.value - mine.value,
                xirr=_rate(sim.xirr),
                price_date=sim.price_date,
            )
        )
    return BenchmarkOut(
        has_investments=bool(portfolio.ops),
        value=mine.value,
        xirr=_rate(mine.xirr),
        items=items,
    )


class RealizedSaleOut(BaseModel):
    date: date
    product_id: int
    product_name: str
    shares: Num
    proceeds: Num
    cost: Num
    gain: Num


class RealizedYearOut(BaseModel):
    year: int
    gains: Num
    losses: Num
    net: Num
    dividends: Num
    fees: Num
    sales: list[RealizedSaleOut]


@router.get("/realized")
def get_realized(
    long_term: bool = False,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
) -> list[RealizedYearOut]:
    """Ganancias y pérdidas de las ventas (FIFO), dividendos y comisiones, por año. Informativo."""
    return [
        RealizedYearOut(
            year=y.year,
            gains=y.gains,
            losses=y.losses,
            net=y.net,
            dividends=y.dividends,
            fees=y.fees,
            sales=[RealizedSaleOut(**vars(s)) for s in y.sales],
        )
        for y in realized_by_year(db, user.id, long_term_only=long_term)
    ]


# ---------------------------------------------------------------- gráfico (R.6g)

Range = Literal["day", "week", "month", "year", "all"]


def range_start(today: date, period: str) -> date:
    """Día cuyo cierre es el punto de partida. «Día» compara con el cierre de ayer (Yahoo da
    un precio por día); «Todo», desde antes de la primera operación."""
    if period == "day":
        return today - timedelta(days=1)
    if period == "week":
        return today - timedelta(days=7)
    if period == "month":
        year, month = (today.year, today.month - 1) if today.month > 1 else (today.year - 1, 12)
        last_day = (date(year + month // 12, month % 12 + 1, 1) - timedelta(days=1)).day
        return date(year, month, min(today.day, last_day))
    if period == "year":
        try:
            return today.replace(year=today.year - 1)
        except ValueError:  # 29 de febrero
            return today.replace(year=today.year - 1, day=28)
    return date.min


class ChartPointOut(BaseModel):
    date: date
    time: datetime | None = None  # en «Día» y «Semana», la hora del punto
    gain: Num
    value: Num  # valor de la cartera (o de la cuenta) en ese punto


class ChartOut(BaseModel):
    range: str
    account_id: int | None
    start: date | None
    end: date
    gain: Num
    gain_pct: Num | None
    points: list[ChartPointOut]
    intraday: bool = False  # puntos cada 10 min (Día) o cada hora (Semana)
    missing: list[str] = []  # productos sin cotización de Yahoo en ese rato


@router.get("/chart")
def get_chart(
    period: Annotated[Range, Query(alias="range")] = "month",
    account_id: int | None = None,
    long_term: bool = False,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
    yahoo: YahooClient = Depends(yahoo_client),
) -> ChartOut:
    if account_id is not None:
        _own_investment_account(db, user, account_id)  # 404 si no es suya
    today = datetime.now(TZ).date()
    if period in ("day", "week"):
        live = intraday_result(db, yahoo, user.id, period, account_id, long_term)
        if live is not None and len(live.points) >= 2:
            return ChartOut(
                range=period,
                account_id=account_id,
                start=live.start,
                end=live.points[-1][0].date(),
                gain=live.gain,
                gain_pct=_rate(live.gain_pct),
                points=[
                    ChartPointOut(date=m.date(), time=m, gain=g, value=v)
                    for (m, g), v in zip(live.points, live.values, strict=True)
                ],
                intraday=True,
                missing=live.missing,
            )
        # Sin cotización de Yahoo (o sin operaciones): lo de siempre, un punto por día
    portfolio = build(db, user.id, today, long_term_only=long_term, account_id=account_id)
    result = period_result(portfolio.series, range_start(today, period))
    if result is None:
        return ChartOut(
            range=period, account_id=account_id, start=None, end=today, gain=Decimal("0.00"),
            gain_pct=None, points=[],
        )  # fmt: skip
    return ChartOut(
        range=period,
        account_id=account_id,
        start=result.start,
        end=today,
        gain=result.gain,
        gain_pct=_rate(result.gain_pct),
        points=[
            ChartPointOut(date=d, gain=g, value=v)
            for (d, g), v in zip(result.points, result.values, strict=True)
        ],
    )
