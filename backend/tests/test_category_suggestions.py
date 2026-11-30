"""Fase 5, paso 5.6: sugerencias de categoría (Naive Bayes con lo ya categorizado)."""

from decimal import Decimal

import pytest
from fastapi.testclient import TestClient

from app.categories.suggest import MIN_TRAINING, NaiveBayes, tokenize


@pytest.fixture
def gerard(login) -> TestClient:
    return login("gerard", is_admin=True)


@pytest.fixture
def padres(login) -> TestClient:
    return login("padres", color="#3555A0")


def _account(client: TestClient) -> int:
    res = client.post("/api/accounts", json={"name": "Efectivo", "kind": "spending"})
    assert res.status_code == 201
    return res.json()["id"]


def _category(client: TestClient, name: str) -> int:
    return next(c["id"] for c in client.get("/api/categories").json() if c["name"] == name)


def _tx(client: TestClient, account: int, description: str, amount: str = "-9.90") -> int:
    res = client.post(
        "/api/transactions",
        json={
            "account_id": account,
            "date": "2026-10-01",
            "description": description,
            "amount": amount,
        },
    )
    assert res.status_code == 201, res.text
    return res.json()["id"]


def _categorized(client: TestClient, account: int, description: str, category: str) -> None:
    tx = _tx(client, account, description)
    res = client.patch(f"/api/transactions/{tx}", json={"category_id": _category(client, category)})
    assert res.status_code == 200


def _suggestions(client: TestClient) -> dict[int, dict]:
    res = client.get("/api/transactions/suggestions")
    assert res.status_code == 200, res.text
    return {s["transaction_id"]: s for s in res.json()}


def _train(client: TestClient, account: int) -> None:
    """Ejemplos inventados, a mano: comercios que ninguna regla de la semilla conoce."""
    for i in range(3):
        _categorized(
            client, account, f"COMPRA TARJ. 4512 CAFETERIA LUNA 0{i + 1}/10", "Comida fuera"
        )
    _categorized(client, account, "COMPRA TARJ. FARMACIA SOL", "Salud")
    _categorized(client, account, "COMPRA TARJ. FARMACIA ROSA", "Salud")
    _categorized(client, account, "COMPRA TARJ. LIBRERIA PAPEL", "Educación / Material uni")


def test_tokenize_drops_noise() -> None:
    assert tokenize("COMPRA TARJ. 1234 netflix.com 05/09") == ["NETFLIX"]
    assert tokenize("Bizum enviat: Cafetería Luna") == ["CAFETERIA", "LUNA"]
    assert tokenize("PAGO*AMZ 123 x") == ["AMZ"]


def test_model_learns_and_predicts() -> None:
    model = NaiveBayes()
    for _ in range(4):
        model.learn("CAFETERIA LUNA", Decimal("-3"), 1)
    model.learn("FARMACIA SOL", Decimal("-12"), 2)
    model.learn("FARMACIA ROSA", Decimal("-8"), 2)

    suggestion = model.predict("COMPRA CAFETERIA LUNA CENTRO", Decimal("-2.50"))
    assert suggestion is not None
    assert suggestion.category_id == 1
    assert 0.5 <= suggestion.confidence <= 1

    farmacia = model.predict("FARMACIA NUEVA", Decimal("-5"))
    assert farmacia is not None and farmacia.category_id == 2


def test_no_suggestion_for_unknown_words_or_too_little_data() -> None:
    model = NaiveBayes()
    for _ in range(MIN_TRAINING):
        model.learn("CAFETERIA LUNA", Decimal("-3"), 1)
    # Ninguna palabra conocida: no adivina por la categoría más usada
    assert model.predict("GIMNASIO TITAN", Decimal("-30")) is None

    small = NaiveBayes()
    small.learn("CAFETERIA LUNA", Decimal("-3"), 1)
    assert small.predict("CAFETERIA LUNA", Decimal("-3")) is None


def test_no_suggestion_when_unclear() -> None:
    model = NaiveBayes()
    for category in (1, 2, 3):
        model.learn("TIENDA CENTRO", Decimal("-10"), category)
        model.learn("TIENDA CENTRO", Decimal("-10"), category)
    # La misma palabra en tres categorías por igual: confianza ~33 %, no se sugiere
    assert model.predict("TIENDA", Decimal("-10")) is None


def test_sign_separates_expense_from_income() -> None:
    model = NaiveBayes()
    for _ in range(3):
        model.learn("TRANSFERENCIA ANA", Decimal("-20"), 1)  # gasto: regalos
        model.learn("TRANSFERENCIA ANA", Decimal("20"), 2)  # ingreso: recibido
    expense = model.predict("ANA", Decimal("-15"))
    income = model.predict("ANA", Decimal("15"))
    assert expense is not None and expense.category_id == 1
    assert income is not None and income.category_id == 2


def test_api_suggests_for_review_transactions(gerard: TestClient) -> None:
    account = _account(gerard)
    _train(gerard, account)
    pending = _tx(gerard, account, "COMPRA TARJ. 9876 CAFETERIA LUNA 15/10")
    unknown = _tx(gerard, account, "COMPRA TARJ. GIMNASIO TITAN")

    suggestions = _suggestions(gerard)
    assert suggestions[pending]["category_id"] == _category(gerard, "Comida fuera")
    assert 50 <= suggestions[pending]["confidence"] <= 100
    assert unknown not in suggestions
    # Solo los por revisar: los ya categorizados no salen
    assert set(suggestions) == {pending}


def test_api_without_history_suggests_nothing(gerard: TestClient) -> None:
    account = _account(gerard)
    _tx(gerard, account, "COMPRA TARJ. CAFETERIA LUNA")
    assert _suggestions(gerard) == {}


def test_internal_transfers_are_not_learned(gerard: TestClient) -> None:
    account = _account(gerard)
    for _ in range(MIN_TRAINING):
        tx = _tx(gerard, account, "TRASPASO LUNA")
        gerard.patch(
            f"/api/transactions/{tx}",
            json={"category_id": _category(gerard, "Otros"), "is_internal_transfer": True},
        )
    _tx(gerard, account, "TRASPASO LUNA")
    assert _suggestions(gerard) == {}


def test_suggestions_isolated_between_users(gerard: TestClient, padres: TestClient) -> None:
    # Lo que categoriza un usuario no enseña nada al otro
    padres_account = _account(padres)
    _train(padres, padres_account)
    padres_pending = _tx(padres, padres_account, "COMPRA TARJ. CAFETERIA LUNA")
    gerard_pending = _tx(gerard, _account(gerard), "COMPRA TARJ. CAFETERIA LUNA")

    assert _suggestions(gerard) == {}
    padres_suggestions = _suggestions(padres)
    assert set(padres_suggestions) == {padres_pending}
    assert gerard_pending not in padres_suggestions


def test_suggestions_require_session(client: TestClient) -> None:
    assert client.get("/api/transactions/suggestions").status_code == 401
