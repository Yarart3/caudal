"""R.6g: gráfico de Inversiones, lo ganado o perdido en un periodo (GET /api/investments/chart).

Productos, precios y operaciones inventados, escritos directamente en la BD (sin Yahoo).
"""

from datetime import date, datetime, timedelta
from decimal import Decimal

import pytest

from app.api.portfolio import range_start
from app.db import SessionLocal
from app.investments.calc import DayValue, period_result
from app.investments.operations import TZ
from app.models import Price
from tests.test_portfolio import account, op, product, user

D = Decimal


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
