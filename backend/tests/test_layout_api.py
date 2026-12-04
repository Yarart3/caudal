"""R.6m: Ajustes → Pantallas (GET/PUT /api/layout). Cada usuario guarda lo suyo."""

from fastapi.testclient import TestClient

MINE = {
    "movimientos": [
        {"id": "tabla", "visible": True},
        {"id": "presupuestos", "visible": False},
    ]
}


def test_requires_login(client: TestClient) -> None:
    assert client.get("/api/layout").status_code == 401


def test_default_is_none_then_saved(login) -> None:
    gerard = login("gerard")
    assert gerard.get("/api/layout").json() == {"layout": None}
    res = gerard.put("/api/layout", json={"layout": MINE})
    assert res.status_code == 200
    assert gerard.get("/api/layout").json() == {"layout": MINE}
    # Volver al orden de fábrica
    gerard.put("/api/layout", json={"layout": None})
    assert gerard.get("/api/layout").json() == {"layout": None}


def test_each_user_has_their_own(login) -> None:
    gerard = login("gerard")
    padres = login("padres")
    gerard.put("/api/layout", json={"layout": MINE})
    assert padres.get("/api/layout").json() == {"layout": None}


def test_rejects_unknown_screens_and_bad_ids(login) -> None:
    gerard = login("gerard")
    for bad in (
        {"ajustes": []},
        {"movimientos": [{"id": "<script>", "visible": True}]},
        {"movimientos": [{"id": "x", "visible": True}] * 41},
    ):
        assert gerard.put("/api/layout", json={"layout": bad}).status_code == 422


def test_saves_the_sidebar_order(login) -> None:
    """R.6o: el orden de la barra lateral va con lo demás de Ajustes → Pantallas."""
    gerard = login("gerard")
    order = {
        "barra": [
            {"id": "movimientos", "visible": True},
            {"id": "patrimonio", "visible": True},
            {"id": "ajustes", "visible": True},
            {"id": "inversiones", "visible": True},
        ]
    }
    assert gerard.put("/api/layout", json={"layout": order}).status_code == 200
    assert gerard.get("/api/layout").json() == {"layout": order}
    assert login("padres").get("/api/layout").json() == {"layout": None}
