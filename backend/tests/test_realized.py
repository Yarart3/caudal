"""Fase 5, paso 5.8: ganancias realizadas por año (FIFO), con operaciones inventadas."""

from datetime import date
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.db import SessionLocal
from app.investments.realized import realized_by_year
from tests.test_portfolio import account, op, product, user

D = Decimal


def _years(db: Session, user_id: int, **kwargs) -> dict[int, object]:
    return {y.year: y for y in realized_by_year(db, user_id, **kwargs)}


def test_fifo_sales_by_year(db: Session) -> None:
    me = user(db)
    broker = account(db, me, "Broker inventado")
    etf = product(db, me, "ETF inventado", "AAA.DE")
    op(db, broker, etf, date(2024, 1, 10), "buy", "1000.00", "10")  # 100 €/part.
    op(db, broker, etf, date(2024, 6, 10), "buy", "1500.00", "10")  # 150 €/part.
    # 15 participaciones: las 10 primeras (1.000 €) + 5 de la segunda compra (750 €)
    op(db, broker, etf, date(2025, 3, 3), "sell", "1800.00", "15")
    # Las 5 que quedan (750 €), vendidas con pérdida
    op(db, broker, etf, date(2026, 2, 2), "sell", "600.00", "5")

    years = _years(db, me.id)
    assert list(years) == [2026, 2025]  # del más reciente al más antiguo
    y2025, y2026 = years[2025], years[2026]
    assert (y2025.gains, y2025.losses, y2025.net) == (D("50.00"), D("0"), D("50.00"))
    assert [(s.cost, s.proceeds, s.gain) for s in y2025.sales] == [
        (D("1750.00"), D("1800.00"), D("50.00"))
    ]
    assert (y2026.gains, y2026.losses, y2026.net) == (D("0"), D("-150.00"), D("-150.00"))


def test_gains_and_losses_are_kept_apart(db: Session) -> None:
    me = user(db)
    broker = account(db, me, "Broker inventado")
    good = product(db, me, "Sube inventado", "UP.DE")
    bad = product(db, me, "Baja inventado", "DOWN.DE", kind="stock")
    op(db, broker, good, date(2026, 1, 5), "buy", "100.00", "1")
    op(db, broker, bad, date(2026, 1, 5), "buy", "100.00", "1")
    op(db, broker, good, date(2026, 5, 5), "sell", "130.00", "1")
    op(db, broker, bad, date(2026, 5, 6), "sell", "80.00", "1")

    y = _years(db, me.id)[2026]
    assert (y.gains, y.losses, y.net) == (D("30.00"), D("-20.00"), D("10.00"))
    assert [s.product_name for s in y.sales] == ["Sube inventado", "Baja inventado"]


def test_dividends_and_fees_by_year_without_sales(db: Session) -> None:
    me = user(db)
    broker = account(db, me, "Broker inventado")
    etf = product(db, me, "ETF inventado", "AAA.DE")
    op(db, broker, etf, date(2025, 1, 10), "buy", "500.00", "5")
    op(db, broker, etf, date(2025, 7, 1), "dividend", "4.20")
    op(db, broker, etf, date(2026, 1, 2), "dividend", "5.10")
    op(db, broker, etf, date(2026, 3, 1), "fee", "1.00")

    years = _years(db, me.id)
    assert (years[2025].dividends, years[2025].sales) == (D("4.20"), [])
    assert (years[2026].dividends, years[2026].fees) == (D("5.10"), D("1.00"))


def test_without_operations(db: Session) -> None:
    assert realized_by_year(db, user(db).id) == []


def test_long_term_only(db: Session) -> None:
    me = user(db)
    broker = account(db, me, "Broker inventado")
    etf = product(db, me, "ETF inventado", "AAA.DE", long_term=True)
    stock = product(db, me, "Acción inventada", "BBB.DE", kind="stock", long_term=False)
    for prod in (etf, stock):
        op(db, broker, prod, date(2026, 1, 5), "buy", "100.00", "1")
        op(db, broker, prod, date(2026, 6, 5), "sell", "110.00", "1")

    assert len(_years(db, me.id)[2026].sales) == 2
    only = _years(db, me.id, long_term_only=True)[2026]
    assert [s.product_name for s in only.sales] == ["ETF inventado"]


@pytest.fixture
def two_users(login) -> tuple[TestClient, TestClient]:
    gerard = login("gerard")
    padres = login("padres", color="#3555A0")
    with SessionLocal() as db:
        for name, proceeds in (("gerard", "120.00"), ("padres", "90.00")):
            owner = user(db, name)
            broker = account(db, owner, "Broker inventado")
            etf = product(db, owner, "ETF inventado", "AAA.DE")
            op(db, broker, etf, date(2026, 2, 1), "buy", "100.00", "1")
            op(db, broker, etf, date(2026, 8, 1), "sell", proceeds, "1")
    return gerard, padres


def test_api_and_isolation(two_users: tuple[TestClient, TestClient]) -> None:
    gerard, padres = two_users
    mine = gerard.get("/api/investments/realized")
    assert mine.status_code == 200
    body = mine.json()
    assert [y["year"] for y in body] == [2026]
    assert (body[0]["net"], body[0]["gains"]) == ("20.00", "20.00")
    assert body[0]["sales"][0]["shares"] == "1.00000000"

    theirs = padres.get("/api/investments/realized").json()
    assert (theirs[0]["net"], theirs[0]["losses"]) == ("-10.00", "-10.00")


def test_api_requires_session(client: TestClient) -> None:
    assert client.get("/api/investments/realized").status_code == 401
