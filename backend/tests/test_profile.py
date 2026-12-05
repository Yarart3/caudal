"""R.6o: menú del perfil. Cambiar la contraseña propia y las sesiones abiertas."""

from fastapi.testclient import TestClient

from app.main import app
from tests.conftest import TEST_PASSWORD

NEW = "otra-contrasena-larga"


def _second_session(
    username: str, password: str = TEST_PASSWORD, agent: str = "Movil"
) -> TestClient:
    other = TestClient(app)
    res = other.post(
        "/api/auth/login",
        json={"username": username, "password": password},
        headers={"User-Agent": agent},
    )
    assert res.status_code == 200
    return other


def test_change_password(login) -> None:
    gerard = login("gerard")
    phone = _second_session("gerard")
    res = gerard.post(
        "/api/auth/password", json={"current_password": TEST_PASSWORD, "new_password": NEW}
    )
    assert res.status_code == 204
    # Esta sesión sigue; la del móvil se cierra
    assert gerard.get("/api/auth/me").status_code == 200
    assert phone.get("/api/auth/me").status_code == 401
    # Entra con la nueva, no con la vieja
    fresh = TestClient(app)
    old = {"username": "gerard", "password": TEST_PASSWORD}
    assert fresh.post("/api/auth/login", json=old).status_code == 401
    new = {"username": "gerard", "password": NEW}
    assert fresh.post("/api/auth/login", json=new).status_code == 200


def test_change_password_errors(login) -> None:
    gerard = login("gerard")
    wrong = gerard.post(
        "/api/auth/password", json={"current_password": "no-es-esta", "new_password": NEW}
    )
    assert wrong.status_code == 400
    assert wrong.json()["detail"] == "La contraseña actual no es correcta"
    short = gerard.post(
        "/api/auth/password", json={"current_password": TEST_PASSWORD, "new_password": "corta"}
    )
    assert short.status_code == 422


def test_wrong_current_password_locks_like_login(login) -> None:
    gerard = login("gerard")
    body = {"current_password": "no-es-esta", "new_password": NEW}
    codes = [gerard.post("/api/auth/password", json=body).status_code for _ in range(5)]
    assert codes == [400, 400, 400, 400, 429]
    right = {"current_password": TEST_PASSWORD, "new_password": NEW}
    assert gerard.post("/api/auth/password", json=right).status_code == 429


def test_requires_login(client: TestClient) -> None:
    assert client.post("/api/auth/password", json={}).status_code in (401, 422)
    assert client.get("/api/auth/sessions").status_code == 401
    assert client.delete("/api/auth/sessions").status_code == 401


def test_sessions_list_and_close(login) -> None:
    gerard = login("gerard")
    phone = _second_session("gerard", agent="Mozilla/5.0 (iPhone)")
    pc = _second_session("gerard", agent="Mozilla/5.0 (Windows NT 10.0)")
    sessions = gerard.get("/api/auth/sessions").json()
    assert len(sessions) == 3
    assert sessions[0]["current"] is True
    assert [s["current"] for s in sessions[1:]] == [False, False]
    agents = {s["user_agent"] for s in sessions[1:]}
    assert agents == {"Mozilla/5.0 (iPhone)", "Mozilla/5.0 (Windows NT 10.0)"}

    # La de ahora no se cierra desde aquí
    assert gerard.delete(f"/api/auth/sessions/{sessions[0]['id']}").status_code == 409
    # Una suelta
    phone_id = next(s["id"] for s in sessions if s["user_agent"] == "Mozilla/5.0 (iPhone)")
    assert gerard.delete(f"/api/auth/sessions/{phone_id}").status_code == 204
    assert phone.get("/api/auth/me").status_code == 401
    # Todas menos esta
    assert gerard.delete("/api/auth/sessions").json() == {"closed": 1}
    assert pc.get("/api/auth/me").status_code == 401
    assert gerard.get("/api/auth/me").status_code == 200
    assert len(gerard.get("/api/auth/sessions").json()) == 1


def test_sessions_isolation(login) -> None:
    gerard = login("gerard")
    padres = login("padres", color="#3555A0")
    theirs = padres.get("/api/auth/sessions").json()[0]["id"]
    assert len(gerard.get("/api/auth/sessions").json()) == 1
    assert gerard.delete(f"/api/auth/sessions/{theirs}").status_code == 404
    gerard.delete("/api/auth/sessions")
    assert padres.get("/api/auth/me").status_code == 200
