"""R.6o: pagos recurrentes apuntados a mano (/api/recurring/manual) y su suma en la tarjeta."""

from datetime import date
from decimal import Decimal

from fastapi.testclient import TestClient

from app.models import ManualRecurring
from app.recurring.service import _manual_payment


def _account(client: TestClient, name: str = "imagin") -> int:
    body = {"name": name, "kind": "spending", "import_format": None, "liquidity_type": "cash"}
    res = client.post("/api/accounts", json=body)
    assert res.status_code == 201
    return res.json()["id"]


def _gym(**fields) -> dict:
    return {
        "name": "Gimnasio",
        "amount": "30.00",
        "frequency": "monthly",
        "start_date": "2026-01-10",
    } | fields


def test_requires_login(client: TestClient) -> None:
    assert client.get("/api/recurring/manual").status_code == 401
    assert client.post("/api/recurring/manual", json=_gym()).status_code == 401


def test_create_list_edit_delete(login) -> None:
    gerard = login("gerard")
    account = _account(gerard)
    category = next(c for c in gerard.get("/api/categories").json() if c["kind"] == "expense")
    res = gerard.post(
        "/api/recurring/manual", json=_gym(account_id=account, category_id=category["id"])
    )
    assert res.status_code == 201
    item = res.json()
    assert gerard.get("/api/recurring/manual").json() == [item]

    # Sale en la tarjeta, en el mes elegido, con el total
    body = gerard.get("/api/recurring?month=2026-03").json()
    assert body["monthly_total"] == "30.00"
    (shown,) = body["items"]
    assert shown["manual_id"] == item["id"]
    assert shown["account_id"] == account
    assert shown["account_name"] == "imagin"
    assert shown["category_name"] == category["name"]
    assert shown["next_date"] == "2026-03-10"
    # Y con el filtro de su cuenta; con el de otra, no
    other = _account(gerard, "Wise")
    assert (
        len(gerard.get(f"/api/recurring?month=2026-03&account_id={account}").json()["items"]) == 1
    )
    assert gerard.get(f"/api/recurring?month=2026-03&account_id={other}").json()["items"] == []
    # Antes de su primer cobro, no sale
    assert gerard.get("/api/recurring?month=2025-12").json()["items"] == []

    # Anual: cuenta 1/12 al mes
    res = gerard.patch(
        f"/api/recurring/manual/{item['id']}",
        json={"frequency": "annual", "amount": "120.00", "category_id": None},
    )
    assert res.status_code == 200
    assert res.json()["category_id"] is None
    assert gerard.get("/api/recurring?month=2026-03").json()["monthly_total"] == "10.00"

    assert gerard.delete(f"/api/recurring/manual/{item['id']}").status_code == 204
    assert gerard.get("/api/recurring/manual").json() == []


def test_rejects_bad_values(login) -> None:
    gerard = login("gerard")
    for bad in (_gym(amount="0"), _gym(name=" "), _gym(frequency="weekly")):
        assert gerard.post("/api/recurring/manual", json=bad).status_code == 422
    item = gerard.post("/api/recurring/manual", json=_gym()).json()
    res = gerard.patch(f"/api/recurring/manual/{item['id']}", json={"name": None})
    assert res.status_code == 422


def test_isolation(login) -> None:
    gerard = login("gerard")
    padres = login("padres", color="#3555A0")
    account = _account(gerard)
    item = gerard.post("/api/recurring/manual", json=_gym()).json()
    url = f"/api/recurring/manual/{item['id']}"
    assert padres.get("/api/recurring/manual").json() == []
    assert padres.get("/api/recurring?month=2026-03").json()["items"] == []
    assert padres.patch(url, json={"name": "x"}).status_code == 404
    assert padres.delete(url).status_code == 404
    # No se puede colgar de una cuenta o categoría de otro
    assert padres.post("/api/recurring/manual", json=_gym(account_id=account)).status_code == 404
    mine = next(c for c in gerard.get("/api/categories").json() if c["kind"] == "expense")
    res = padres.post("/api/recurring/manual", json=_gym(category_id=mine["id"]))
    assert res.status_code == 404


def test_next_date() -> None:
    """Mensual el 31: en febrero, el último día; mirando el mes actual, desde hoy."""
    item = ManualRecurring(
        id=1, name="x", amount=Decimal(10), frequency="monthly", start_date=date(2026, 1, 31)
    )
    february = _manual_payment(item, date(2026, 2, 1), date(2026, 6, 1), {}, {})
    assert february is not None and february.next_date == date(2026, 2, 28)
    # Mes actual (junio), hoy 20: el próximo es el 30 de junio
    june = _manual_payment(item, date(2026, 6, 1), date(2026, 6, 20), {}, {})
    assert june is not None and june.next_date == date(2026, 6, 30)
    yearly = ManualRecurring(
        id=2, name="y", amount=Decimal(120), frequency="annual", start_date=date(2025, 3, 5)
    )
    found = _manual_payment(yearly, date(2026, 1, 1), date(2027, 1, 1), {}, {})
    assert found is not None and found.next_date == date(2026, 3, 5)
    assert found.monthly_amount == 10
