"""Fase 5, paso 5.7: previsión del gasto del mes siguiente (GET /api/forecast), con
movimientos inventados."""

from datetime import date
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Account, Category, Transaction, User


@pytest.fixture
def gerard(login) -> TestClient:
    return login("gerard", is_admin=True)


@pytest.fixture
def padres(login) -> TestClient:
    return login("padres", color="#3555A0")


@pytest.fixture
def account(gerard: TestClient, make_account) -> Account:
    return make_account("imagin", username="gerard")


def _category(db: Session, name: str, username: str = "gerard") -> int:
    return db.scalar(
        select(Category.id)
        .join(User, User.id == Category.user_id)
        .where(Category.name == name, User.username == username)
    )


def _add(db: Session, account: Account, day: str, description: str, amount: str, **fields) -> None:
    db.add(
        Transaction(
            account_id=account.id,
            date=date.fromisoformat(day),
            description=description,
            amount=Decimal(amount),
            category_status="manual" if fields.get("category_id") else "review",
            **fields,
        )
    )
    db.commit()


def _get(client: TestClient, month: str | None = "2026-09") -> dict:
    res = client.get("/api/forecast", params={"month": month} if month else {})
    assert res.status_code == 200, res.text
    return res.json()


def _netflix(db: Session, account: Account) -> None:
    for month in ("07", "08", "09"):
        _add(db, account, f"2026-{month}-05", f"COMPRA TARJ. NETFLIX.COM {month}/26", "-12.99")


def test_recurring_plus_moving_average(gerard: TestClient, db: Session, account: Account) -> None:
    super_id = _category(db, "Supermercado")
    _netflix(db, account)
    _add(db, account, "2026-07-10", "MERCADONA", "-100.00", category_id=super_id)
    _add(db, account, "2026-08-10", "MERCADONA", "-200.00", category_id=super_id)
    _add(db, account, "2026-09-10", "MERCADONA", "-300.00", category_id=super_id)

    body = _get(gerard)
    assert body["month"] == "2026-10"
    assert body["based_on"] == ["2026-07", "2026-08", "2026-09"]
    assert Decimal(body["recurring_total"]) == Decimal("12.99")
    # Netflix no cuenta dos veces: la media es solo del súper
    assert Decimal(body["variable_average"]) == Decimal("200.00")
    assert Decimal(body["total"]) == Decimal("212.99")
    assert [r["date"] for r in body["recurring"]] == ["2026-10-05"]
    assert body["categories"][0]["name"] == "Supermercado"
    assert Decimal(body["categories"][0]["amount"]) == Decimal("200.00")
    assert body["categories"][1]["name"] == "Sin categoría"  # Netflix sin categoría


def test_annual_payment_only_in_its_month(
    gerard: TestClient, db: Session, account: Account
) -> None:
    _add(db, account, "2024-10-15", "SEGURO HOGAR", "-300.00")
    _add(db, account, "2025-10-15", "SEGURO HOGAR", "-300.00")
    _add(db, account, "2026-09-01", "PAN", "-3.00")

    october = _get(gerard, "2026-09")
    assert Decimal(october["recurring_total"]) == Decimal("300.00")
    assert [r["description"] for r in october["recurring"]] == ["SEGURO HOGAR"]

    _add(db, account, "2026-08-01", "PAN", "-3.00")
    september = _get(gerard, "2026-08")
    assert Decimal(september["recurring_total"]) == Decimal("0.00")


def test_months_without_data_are_skipped(gerard: TestClient, db: Session, account: Account) -> None:
    _add(db, account, "2026-05-10", "PAN", "-90.00")
    _add(db, account, "2026-06-10", "PAN", "-30.00")
    # julio sin nada importado
    _add(db, account, "2026-08-10", "PAN", "-60.00")
    _add(db, account, "2026-09-10", "PAN", "-90.00")

    body = _get(gerard)
    assert body["based_on"] == ["2026-06", "2026-08", "2026-09"]
    assert Decimal(body["variable_average"]) == Decimal("60.00")


def test_internal_transfers_and_income_are_ignored(
    gerard: TestClient, db: Session, account: Account
) -> None:
    _add(db, account, "2026-09-02", "TRASPASO A WISE", "-500.00", is_internal_transfer=True)
    _add(db, account, "2026-09-03", "NOMINA", "1200.00")
    _add(db, account, "2026-09-04", "PAN", "-10.00")
    body = _get(gerard)
    assert Decimal(body["total"]) == Decimal("10.00")


def test_without_data(gerard: TestClient) -> None:
    body = _get(gerard, None)
    assert body["based_on"] == []
    assert Decimal(body["total"]) == Decimal("0")
    assert body["categories"] == []


def test_bad_month(gerard: TestClient) -> None:
    assert gerard.get("/api/forecast?month=2026-13").status_code == 422


def test_forecast_isolated_between_users(
    gerard: TestClient, padres: TestClient, db: Session, account: Account, make_account
) -> None:
    _add(db, account, "2026-09-10", "PAN", "-40.00")
    other = make_account("imagin", username="padres")
    _add(db, other, "2026-09-10", "CAIXA COMPRA", "-999.00")

    assert Decimal(_get(gerard)["total"]) == Decimal("40.00")
    assert Decimal(_get(padres)["total"]) == Decimal("999.00")


def test_forecast_requires_session(client: TestClient) -> None:
    assert client.get("/api/forecast").status_code == 401
