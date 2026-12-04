"""R.6o: intereses estimados día a día (fondo monetario de Wise) y su API.

Casos hechos a mano:
- 1000 € quietos al 3,65 % durante 365 días → 1000 × 0,0365 = 36,50 € (compuesto diario:
  (1 + 0,0365)^(1/365) elevado a 365 = 1,0365 justo).
- Mismo dinero, 3,65 % el primer año y 0 % después → se queda en 36,50.
- Ajuste: el banco dice 1010 € un día en que los movimientos dan 1000 → 10 € de intereses
  ese día, y desde ahí rinde sobre 1010.
"""

from datetime import date, datetime, timedelta
from decimal import Decimal

from fastapi.testclient import TestClient

from app.dashboard.interest import AccruedInterest, daily_factor
from app.investments.operations import TZ

START = date(2025, 1, 1)
TODAY = date(2025, 12, 31)


def _flat(amount: str):
    value = Decimal(amount)
    return lambda _day: value


def test_one_year_compounds_to_the_annual_rate() -> None:
    accrued = AccruedInterest([(START, Decimal("3.65"))], [], _flat("1000"), TODAY)
    assert accrued.at(START + timedelta(days=364)).quantize(Decimal("0.01")) == Decimal("36.50")
    # Antes de empezar, nada
    assert accrued.at(START - timedelta(days=1)) == 0


def test_daily_factor_is_zero_without_rate() -> None:
    assert daily_factor(Decimal(0)) == 0


def test_rate_periods() -> None:
    rates = [(START, Decimal("3.65")), (date(2026, 1, 1), Decimal(0))]
    accrued = AccruedInterest(rates, [], _flat("1000"), date(2026, 6, 30))
    assert accrued.at(date(2026, 6, 30)).quantize(Decimal("0.01")) == Decimal("36.50")


def test_future_days_count_as_today() -> None:
    accrued = AccruedInterest([(START, Decimal("3.65"))], [], _flat("1000"), date(2025, 1, 10))
    assert accrued.at(date(2030, 1, 1)) == accrued.at(date(2025, 1, 10))


def test_adjustment_sets_the_interest_and_keeps_growing() -> None:
    adjust = date(2025, 3, 1)
    accrued = AccruedInterest(
        [(START, Decimal("3.65"))], [(adjust, Decimal("1010"))], _flat("1000"), TODAY
    )
    assert accrued.at(adjust) == Decimal("10")
    # Al día siguiente rinde sobre 1010
    expected = Decimal("10") + Decimal("1010") * daily_factor(Decimal("3.65"))
    assert accrued.at(adjust + timedelta(days=1)) == expected


def test_adjustment_without_rate_is_a_fixed_offset() -> None:
    adjust = date(2025, 3, 1)
    accrued = AccruedInterest([], [(adjust, Decimal("1005.08"))], _flat("1000"), TODAY)
    assert accrued.at(TODAY) == Decimal("5.08")


def test_no_interest_on_a_negative_balance() -> None:
    accrued = AccruedInterest([(START, Decimal("3.65"))], [], _flat("-50"), TODAY)
    assert accrued.at(TODAY) == 0


def test_balance_changes_are_followed() -> None:
    """Desde el día 10, 2000 €: el día 11 rinde sobre 2000."""

    def base(day: date) -> Decimal:
        return Decimal(2000) if day >= date(2025, 1, 10) else Decimal(1000)

    accrued = AccruedInterest([(START, Decimal("3.65"))], [], base, TODAY)
    f = daily_factor(Decimal("3.65"))
    day9 = accrued.at(date(2025, 1, 9))
    day10 = accrued.at(date(2025, 1, 10))
    day11 = accrued.at(date(2025, 1, 11))
    assert day10 == day9 + (Decimal(1000) + day9) * f  # el día 10 usa el saldo del 9
    assert day11 == day10 + (Decimal(2000) + day10) * f


# ---------- API ----------


def _account(client: TestClient, name: str = "Wise") -> int:
    body = {
        "name": name,
        "kind": "spending",
        "import_format": None,
        "liquidity_type": "money_market",
    }
    res = client.post("/api/accounts", json=body)
    assert res.status_code == 201
    return res.json()["id"]


def _tx(client: TestClient, account: int, day: str, amount: str) -> None:
    body = {"account_id": account, "date": day, "description": "Ingreso", "amount": amount}
    assert client.post("/api/transactions", json=body).status_code == 201


def test_api_rates_and_adjustments(login) -> None:
    gerard = login("gerard")
    account = _account(gerard)
    _tx(gerard, account, "2025-01-01", "1000.00")
    url = f"/api/accounts/{account}/interest"

    empty = gerard.get(url).json()
    assert empty["rates"] == [] and empty["adjustments"] == []
    assert Decimal(empty["interest"]) == 0
    assert Decimal(empty["total"]) == Decimal("1000.00")

    res = gerard.post(f"{url}/rates", json={"start_date": "2025-01-01", "rate": "2.32"})
    assert res.status_code == 200
    body = res.json()
    assert [Decimal(r["rate"]) for r in body["rates"]] == [Decimal("2.32")]
    assert Decimal(body["interest"]) > 0
    # La misma fecha sustituye el interés
    body = gerard.post(f"{url}/rates", json={"start_date": "2025-01-01", "rate": "2.5"}).json()
    assert [Decimal(r["rate"]) for r in body["rates"]] == [Decimal("2.5")]

    # Ajuste de hoy: el total es justo el saldo real
    body = gerard.post(f"{url}/adjustments", json={"real_balance": "1234.56"}).json()
    assert body["total"] == "1234.56"
    assert len(body["adjustments"]) == 1

    # Patrimonio y Movimientos lo cuentan
    today_month = body["today"][:7]
    worth = gerard.get(f"/api/dashboard/net-worth?month={today_month}").json()
    mine = next(a for a in worth["accounts"] if a["id"] == account)
    assert mine["balance"] == "1234.56"
    assert mine["interest"] == "234.56"
    cash = gerard.get(f"/api/dashboard/cashflow?month={today_month}").json()
    assert cash["cash_total"] == "1234.56"

    # Borrar
    adjustment_id = body["adjustments"][0]["id"]
    rate_id = body["rates"][0]["id"]
    assert gerard.delete(f"{url}/adjustments/{adjustment_id}").status_code == 204
    assert gerard.delete(f"{url}/rates/{rate_id}").status_code == 204
    after = gerard.get(url).json()
    assert Decimal(after["total"]) == Decimal("1000.00")


def test_api_rejects_bad_values(login) -> None:
    gerard = login("gerard")
    account = _account(gerard)
    url = f"/api/accounts/{account}/interest"
    bad_rate = gerard.post(f"{url}/rates", json={"start_date": "2025-01-01", "rate": "-1"})
    assert bad_rate.status_code == 422
    tomorrow = (datetime.now(TZ).date() + timedelta(days=2)).isoformat()
    future = gerard.post(f"{url}/adjustments", json={"date": tomorrow, "real_balance": "1"})
    assert future.status_code == 422


def test_api_isolation(login) -> None:
    gerard = login("gerard")
    padres = login("padres")
    account = _account(gerard)
    url = f"/api/accounts/{account}/interest"
    body = gerard.post(f"{url}/rates", json={"start_date": "2025-01-01", "rate": "2"}).json()
    rate_id = body["rates"][0]["id"]
    assert padres.get(url).status_code == 404
    assert (
        padres.post(f"{url}/rates", json={"start_date": "2025-01-01", "rate": "2"}).status_code
        == 404
    )
    assert padres.delete(f"{url}/rates/{rate_id}").status_code == 404
    assert padres.post(f"{url}/adjustments", json={"real_balance": "1"}).status_code == 404
    # Un periodo de una cuenta no se borra desde otra cuenta (aunque sea del mismo usuario)
    other = _account(gerard, "Otra")
    assert gerard.delete(f"/api/accounts/{other}/interest/rates/{rate_id}").status_code == 404
