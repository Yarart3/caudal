"""R.6g: gráfico de Inversiones, lo ganado o perdido en un periodo (GET /api/investments/chart).

Productos, precios y operaciones inventados, escritos directamente en la BD (sin Yahoo).
"""

import json
from datetime import date, datetime, time, timedelta
from decimal import Decimal

import pytest

from app.api.portfolio import range_start
from app.api.products import yahoo_client
from app.db import SessionLocal
from app.investments import intraday
from app.investments.calc import DayValue, period_result
from app.investments.operations import TZ
from app.main import app
from app.models import Price, Product
from app.prices.yahoo import YahooClient
from tests.test_portfolio import account, op, product, user

D = Decimal


# ---------------------------------------------------------------- Yahoo simulado


class FakeYahoo:
    """Responde a /chart con los precios de `quotes[símbolo]` = [(datetime, precio)]."""

    def __init__(self, quotes: dict[str, list[tuple[datetime, str]]], previous: str = "10"):
        self.quotes = quotes
        self.previous = previous
        self.currency: dict[str, str] = {}
        self.urls: list[str] = []

    def __call__(self, url: str, timeout: float) -> bytes:
        self.urls.append(url)
        symbol = url.split("/chart/")[1].split("?")[0]
        rows = self.quotes.get(symbol)
        if rows is None:
            return json.dumps({"chart": {"result": None, "error": {"code": "Not Found"}}}).encode()
        result = {
            "meta": {
                "currency": self.currency.get(symbol, "EUR"),
                "exchangeTimezoneName": "Europe/Madrid",
                "chartPreviousClose": float(self.previous),
            },
            "timestamp": [int(m.timestamp()) for m, _ in rows],
            "indicators": {"quote": [{"close": [float(p) for _, p in rows]}]},
        }
        return json.dumps({"chart": {"result": [result]}}).encode()


@pytest.fixture(autouse=True)
def fake_yahoo():
    """Por defecto, Yahoo no conoce nada (se usa el gráfico de un punto por día)."""
    fake = FakeYahoo({})
    app.dependency_overrides[yahoo_client] = lambda: YahooClient(fake)
    intraday.clear_cache()
    yield fake
    app.dependency_overrides.pop(yahoo_client, None)
    intraday.clear_cache()


def series(*rows: tuple[str, str, str]) -> list[DayValue]:
    return [DayValue(date.fromisoformat(d), D(v), D(f)) for d, v, f in rows]


# ---------------------------------------------------------------- cálculo


def test_a_buy_is_not_a_gain():
    s = series(
        ("2026-03-01", "1000", "1000"),  # compra de 1.000
        ("2026-03-02", "1010", "0"),
        ("2026-03-03", "1110", "100"),  # compra de 100 y +0 de mercado
        ("2026-03-04", "1100", "0"),
    )
    result = period_result(s, date(2026, 3, 1))
    assert result.points == [
        (date(2026, 3, 1), D("0")),
        (date(2026, 3, 2), D("10.00")),
        (date(2026, 3, 3), D("10.00")),
        (date(2026, 3, 4), D("0.00")),
    ]
    assert result.gain == D("0.00")


def test_dividends_and_sales_count_as_money_out():
    s = series(
        ("2026-03-01", "1000", "1000"),
        ("2026-03-02", "1000", "-5"),  # dividendo de 5: el valor no cambia, pero se ha ganado
        ("2026-03-03", "500", "-520"),  # venta por 520 de algo que valía 500 → +20
    )
    result = period_result(s, date(2026, 3, 1))
    assert [g for _, g in result.points] == [D("0"), D("5.00"), D("25.00")]


def test_before_the_first_operation_starts_from_zero():
    s = series(("2026-03-02", "1000", "1000"), ("2026-03-03", "1050", "0"))
    result = period_result(s, date(2020, 1, 1))
    assert result.start == date(2026, 3, 1)
    assert result.points[0] == (date(2026, 3, 1), D("0"))
    assert result.gain == D("50.00")
    # Dietz: 50 / (0 + 1000 · 2/2) = 5 %
    assert result.gain_pct == D("0.05")


def test_percentage_weights_money_added_late():
    s = series(
        ("2026-03-01", "1000", "0"),
        # Aportación a mitad: pesa 11/20 (cuenta su propio día, como en `year_returns`)
        ("2026-03-11", "2100", "1000"),
        ("2026-03-21", "2100", "0"),
    )
    result = period_result(s, date(2026, 3, 1))
    assert result.gain == D("100.00")
    assert result.gain_pct == D("100") / D("1550")  # 1.000 + 1.000 · 11/20


def test_empty_series():
    assert period_result([], date(2026, 3, 1)) is None


@pytest.mark.parametrize(
    ("period", "start"),
    [
        ("day", date(2026, 3, 30)),
        ("week", date(2026, 3, 24)),
        ("month", date(2026, 2, 28)),  # 31 de marzo → 28 de febrero
        ("year", date(2025, 3, 31)),
        ("all", date.min),
    ],
)
def test_range_start(period, start):
    assert range_start(date(2026, 3, 31), period) == start


def test_range_start_leap_day():
    assert range_start(date(2028, 2, 29), "year") == date(2027, 2, 28)


# ---------------------------------------------------------------- API


@pytest.fixture
def two_accounts(login) -> dict:
    """Gerard con una compra en cada cuenta hace 3 días; el precio sube a la mitad de camino."""
    client = login("gerard")
    today = datetime.now(TZ).date()
    with SessionLocal() as db:
        me = user(db)
        scalable = account(db, me, "Scalable")
        tr = account(db, me, "Trade Republic", "mixed")
        etf = product(db, me, "ETF inventado", "AAA.DE", isin="XX0000000003")
        for days, price in ((3, "10"), (1, "12")):
            db.add(
                Price(
                    product_id=etf.id,
                    date=today - timedelta(days=days),
                    price=D(price),
                    currency="EUR",
                    source="yahoo",
                    fetched_at=datetime.now(TZ),
                )
            )
        db.commit()
        op(db, scalable, etf, today - timedelta(days=3), "buy", "100.00", "10")
        op(db, tr, etf, today - timedelta(days=3), "buy", "50.00", "5")
        return {"client": client, "scalable": scalable.id, "tr": tr.id, "today": today}


def test_chart_all_accounts(two_accounts):
    body = two_accounts["client"].get("/api/investments/chart", params={"range": "all"}).json()
    assert body["gain"] == "30.00"  # 15 participaciones × (12 − 10)
    assert body["points"][-1]["value"] == "180.00"  # 15 × 12
    assert body["points"][0]["gain"] == "0"
    assert body["points"][-1]["date"] == two_accounts["today"].isoformat()
    assert body["gain_pct"] == "0.200000"


def test_chart_one_account(two_accounts):
    client = two_accounts["client"]
    body = client.get(
        "/api/investments/chart", params={"range": "all", "account_id": two_accounts["tr"]}
    ).json()
    assert (body["account_id"], body["gain"]) == (two_accounts["tr"], "10.00")


def test_chart_day_compares_with_yesterday(two_accounts):
    body = two_accounts["client"].get("/api/investments/chart", params={"range": "day"}).json()
    assert len(body["points"]) == 2
    assert body["gain"] == "0.00"  # ayer y hoy, el mismo precio (12)


def test_chart_without_investments(login):
    body = login("gerard").get("/api/investments/chart").json()
    assert (body["range"], body["points"], body["gain"], body["gain_pct"]) == (
        "month",
        [],
        "0.00",
        None,
    )


def test_chart_bad_range(login):
    assert (
        login("gerard").get("/api/investments/chart", params={"range": "hora"}).status_code == 422
    )


def test_chart_requires_login(client):
    assert client.get("/api/investments/chart").status_code == 401


def test_chart_other_users_account_is_404(two_accounts, login):
    padres = login("padres")
    res = padres.get("/api/investments/chart", params={"account_id": two_accounts["scalable"]})
    assert res.status_code == 404


def test_chart_spending_account_is_422(login):
    client = login("gerard")
    imagin = client.post("/api/accounts", json={"name": "imagin", "kind": "spending"}).json()
    res = client.get("/api/investments/chart", params={"account_id": imagin["id"]})
    assert res.status_code == 422


# ---------------------------------------------------------------- Día y Semana con hora


def at(day: date, hour: int, minute: int = 0) -> datetime:
    return datetime.combine(day, time(hour, minute), tzinfo=TZ)


def test_day_curve_every_10_minutes(two_accounts, fake_yahoo):
    today = two_accounts["today"]
    yesterday = today - timedelta(days=1)
    fake_yahoo.quotes["AAA.DE"] = [
        (at(yesterday, 17, 30), "12"),  # cierre de ayer: el punto de partida
        (at(today, 9, 0), "12"),
        (at(today, 9, 5), "12.5"),
        (at(today, 9, 10), "13"),
        (at(today, 9, 15), "13"),
    ]
    body = two_accounts["client"].get("/api/investments/chart", params={"range": "day"}).json()
    assert body["intraday"] is True
    assert body["start"] == yesterday.isoformat()
    # 15 participaciones: 9:00-9:10 → 12,5 (+7,50); 9:10-9:20 → 13 (+15)
    assert [p["gain"] for p in body["points"]] == ["0", "7.50", "15.00"]
    # Cada punto, con la hora del último precio de su tramo
    assert [p["time"][11:16] for p in body["points"]] == ["09:00", "09:05", "09:15"]
    assert body["gain"] == "15.00"
    assert body["gain_pct"] == "0.083333"  # 15 / (15 × 12)
    assert [p["value"] for p in body["points"]] == ["180.00", "187.50", "195.00"]
    assert body["missing"] == []
    # A Yahoo solo le llega el símbolo
    assert all("AAA.DE" in u and "range=5d" in u and "interval=5m" in u for u in fake_yahoo.urls)


def test_day_curve_for_one_account(two_accounts, fake_yahoo):
    today = two_accounts["today"]
    fake_yahoo.quotes["AAA.DE"] = [
        (at(today - timedelta(days=1), 17, 30), "12"),
        (at(today, 9, 0), "13"),
    ]
    body = (
        two_accounts["client"]
        .get("/api/investments/chart", params={"range": "day", "account_id": two_accounts["tr"]})
        .json()
    )
    assert body["gain"] == "5.00"  # 5 participaciones × 1 €


def test_week_curve_every_hour(two_accounts, fake_yahoo):
    today = two_accounts["today"]
    fake_yahoo.previous = "10"  # cierre antes de la semana
    fake_yahoo.quotes["AAA.DE"] = [
        (at(today - timedelta(days=2), 10, 0), "10"),
        (at(today - timedelta(days=2), 10, 30), "11"),
        (at(today, 10, 0), "12"),
    ]
    body = two_accounts["client"].get("/api/investments/chart", params={"range": "week"}).json()
    assert body["intraday"] is True
    assert body["points"][-1]["gain"] == "30.00"  # 15 × (12 − 10)
    assert "interval=60m" in fake_yahoo.urls[0]


def test_a_buy_today_is_not_a_gain(two_accounts, fake_yahoo):
    today = two_accounts["today"]
    with SessionLocal() as db:
        from app.models import Account

        tr = db.get(Account, two_accounts["tr"])
        etf = db.get(Product, fake_product_id(db))
        op(db, tr, etf, today, "buy", "120.00", "10")  # 10 a 12 € hoy
    fake_yahoo.quotes["AAA.DE"] = [
        (at(today - timedelta(days=1), 17, 30), "12"),
        (at(today, 9, 0), "12"),
    ]
    body = two_accounts["client"].get("/api/investments/chart", params={"range": "day"}).json()
    assert body["gain"] == "0.00"


def test_without_yahoo_falls_back_to_one_point_per_day(two_accounts):
    body = two_accounts["client"].get("/api/investments/chart", params={"range": "week"}).json()
    assert body["intraday"] is False
    assert all(p["time"] is None for p in body["points"])


def fake_product_id(db) -> int:
    from sqlalchemy import select

    return db.scalar(select(Product.id).where(Product.source_id == "AAA.DE"))


def test_pence_are_converted_like_daily_prices(login, fake_yahoo):
    """Un ETF de Londres cotiza en peniques (GBp): 2.500 GBp = 25 GBP. Antes se quedaba fuera."""
    client = login("gerard")
    today = datetime.now(TZ).date()
    yesterday = today - timedelta(days=1)
    with SessionLocal() as db:
        from app.models import ExchangeRate

        me = user(db)
        acc = account(db, me, "Broker")
        etf = product(db, me, "ETF de Londres inventado", "XXL.L", isin="XX0000000044")
        db.add(
            Price(
                product_id=etf.id,
                date=today - timedelta(days=5),
                price=D("24"),
                currency="GBP",
                source="yahoo",
                fetched_at=datetime.now(TZ),
            )
        )
        db.add(
            ExchangeRate(
                currency="GBP", date=today - timedelta(days=5), rate=D("1.2"), source="yahoo"
            )
        )
        db.commit()
        op(db, acc, etf, today - timedelta(days=5), "buy", "288.00", "10")
    fake_yahoo.currency["XXL.L"] = "GBp"
    fake_yahoo.quotes["XXL.L"] = [(at(yesterday, 16, 30), "2400"), (at(today, 9, 0), "2500")]
    body = client.get("/api/investments/chart", params={"range": "day"}).json()
    assert body["intraday"] is True
    assert body["points"][-1]["value"] == "300.00"  # 10 × 25 GBP × 1,2
    assert body["gain"] == "12.00"  # 10 × 1 GBP × 1,2


# ---------------------------------------------------------------- posiciones por cuenta (R.6h)


def test_positions_of_one_account(two_accounts):
    client = two_accounts["client"]
    both = client.get("/api/investments/positions").json()
    assert both["items"][0]["shares"] == "15.00000000"
    tr = client.get("/api/investments/positions", params={"account_id": two_accounts["tr"]}).json()
    [item] = tr["items"]
    assert (item["shares"], item["cost"], item["accounts"]) == (
        "5.00000000",
        "50.00",
        ["Trade Republic"],
    )
    assert item["weight"] == "1.000000"


def test_positions_of_another_users_account_is_404(two_accounts, login):
    padres = login("padres")
    res = padres.get("/api/investments/positions", params={"account_id": two_accounts["tr"]})
    assert res.status_code == 404
