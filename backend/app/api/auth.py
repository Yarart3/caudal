"""Inicio de sesión: tarjetas de "¿Quién entra?", login, logout y el usuario actual.

R.6o (menú del perfil): cambiar la contraseña propia (POST /api/auth/password) y las sesiones
abiertas (GET /api/auth/sessions, DELETE /api/auth/sessions/{id} y DELETE /api/auth/sessions
para cerrar todas menos esta).
"""

import math
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.api.setup import MIN_PASSWORD_LENGTH
from app.auth.deps import current_user
from app.auth.security import hash_password, hash_token, verify_password
from app.auth.sessions import (
    SESSION_COOKIE,
    clear_session_cookie,
    create_session,
    delete_session,
    session_expired,
    set_session_cookie,
)
from app.config import get_settings
from app.db import get_db
from app.models import User, UserSession

router = APIRouter(prefix="/api/auth", tags=["auth"])

WRONG_CREDENTIALS = "Usuario o contraseña incorrectos"

# Hash de una contraseña cualquiera. Si el usuario no existe se verifica contra él, para que
# la respuesta tarde lo mismo y no se pueda adivinar qué usuarios existen por el tiempo.
_DUMMY_HASH = hash_password("caudal-usuario-inexistente")


class UserCard(BaseModel):
    """Lo mínimo para las tarjetas de "¿Quién entra?" (sin datos sensibles)."""

    username: str
    display_name: str
    initial: str
    color: str


class Me(UserCard):
    is_admin: bool


class LoginRequest(BaseModel):
    username: str
    password: str


def _card(user: User) -> UserCard:
    return UserCard(
        username=user.username,
        display_name=user.display_name,
        initial=user.display_name[:1].upper(),
        color=user.color,
    )


def _me(user: User) -> Me:
    return Me(**_card(user).model_dump(), is_admin=user.is_admin)


def _locked_error(locked_until: datetime, now: datetime) -> HTTPException:
    minutes = max(1, math.ceil((locked_until - now).total_seconds() / 60))
    unit = "minuto" if minutes == 1 else "minutos"
    return HTTPException(
        status.HTTP_429_TOO_MANY_REQUESTS,
        detail=f"Demasiados intentos fallidos. Vuelve a probar en {minutes} {unit}",
    )


@router.get("/users")
def list_users(db: Session = Depends(get_db)) -> list[UserCard]:
    users = db.scalars(select(User).where(User.is_active).order_by(User.id))
    return [_card(u) for u in users]


@router.post("/login")
def login(
    body: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)
) -> Me:
    settings = get_settings()
    now = datetime.now(UTC)
    user = db.scalar(select(User).where(User.username == body.username))

    # Un usuario desactivado responde igual que uno que no existe
    if user is None or not user.is_active:
        verify_password(_DUMMY_HASH, body.password)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail=WRONG_CREDENTIALS)

    # Bloqueado: no se comprueba la contraseña, ni siquiera si es la correcta
    if user.locked_until is not None and user.locked_until > now:
        raise _locked_error(user.locked_until, now)

    if not verify_password(user.password_hash, body.password):
        user.failed_attempts += 1
        if user.failed_attempts >= settings.login_max_attempts:
            user.failed_attempts = 0
            user.locked_until = now + timedelta(minutes=settings.login_lockout_min)
            db.commit()
            raise _locked_error(user.locked_until, now)
        db.commit()
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail=WRONG_CREDENTIALS)

    user.failed_attempts = 0
    user.locked_until = None
    db.commit()
    token = create_session(db, user, request.headers.get("user-agent"))
    set_session_cookie(response, token)
    return _me(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    response: Response,
    db: Session = Depends(get_db),
    token: str | None = Cookie(default=None, alias=SESSION_COOKIE),
) -> None:
    """Cierra la sesión. Funciona aunque ya hubiera caducado."""
    if token:
        delete_session(db, token)
    clear_session_cookie(response)


@router.get("/me")
def me(user: User = Depends(current_user)) -> Me:
    return _me(user)


# ---------- Menú del perfil (R.6o) ----------


class PasswordChange(BaseModel):
    current_password: str
    new_password: str


@router.post("/password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(
    body: PasswordChange,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
    token: str | None = Cookie(default=None, alias=SESSION_COOKIE),
) -> Response:
    """Cambia la contraseña propia. Pide la actual (un fallo cuenta como un intento de entrar,
    con el mismo bloqueo) y cierra las demás sesiones; esta sigue abierta."""
    settings = get_settings()
    now = datetime.now(UTC)
    if user.locked_until is not None and user.locked_until > now:
        raise _locked_error(user.locked_until, now)
    if not verify_password(user.password_hash, body.current_password):
        user.failed_attempts += 1
        if user.failed_attempts >= settings.login_max_attempts:
            user.failed_attempts = 0
            user.locked_until = now + timedelta(minutes=settings.login_lockout_min)
            db.commit()
            raise _locked_error(user.locked_until, now)
        db.commit()
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, detail="La contraseña actual no es correcta"
        )
    if len(body.new_password) < MIN_PASSWORD_LENGTH:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"La contraseña nueva tiene que tener al menos {MIN_PASSWORD_LENGTH} caracteres",
        )
    user.password_hash = hash_password(body.new_password)
    user.failed_attempts = 0
    _close_others(db, user, token)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


class SessionOut(BaseModel):
    id: int
    created_at: datetime
    last_seen_at: datetime
    user_agent: str | None
    current: bool


def _close_others(db: Session, user: User, token: str | None) -> int:
    mine = hash_token(token) if token else ""
    result = db.execute(
        delete(UserSession).where(UserSession.user_id == user.id, UserSession.token_hash != mine)
    )
    return result.rowcount or 0


@router.get("/sessions")
def list_sessions(
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
    token: str | None = Cookie(default=None, alias=SESSION_COOKIE),
) -> list[SessionOut]:
    """Las sesiones abiertas del usuario (sin las caducadas), la de ahora primero."""
    now = datetime.now(UTC)
    mine = hash_token(token) if token else ""
    sessions = [
        s
        for s in db.scalars(select(UserSession).where(UserSession.user_id == user.id))
        if not session_expired(s, now)
    ]
    sessions.sort(key=lambda s: (s.token_hash != mine, -s.last_seen_at.timestamp()))
    return [
        SessionOut(
            id=s.id,
            created_at=s.created_at,
            last_seen_at=s.last_seen_at,
            user_agent=s.user_agent,
            current=s.token_hash == mine,
        )
        for s in sessions
    ]


@router.delete("/sessions/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def close_session(
    session_id: int,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
    token: str | None = Cookie(default=None, alias=SESSION_COOKIE),
) -> Response:
    session = db.scalar(
        select(UserSession).where(UserSession.id == session_id, UserSession.user_id == user.id)
    )
    if session is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Sesión no encontrada")
    if token and session.token_hash == hash_token(token):
        raise HTTPException(
            status.HTTP_409_CONFLICT, detail="Esta es la sesión de ahora: usa «Cerrar sesión»"
        )
    db.delete(session)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/sessions")
def close_other_sessions(
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
    token: str | None = Cookie(default=None, alias=SESSION_COOKIE),
) -> dict[str, int]:
    """Cierra todas las sesiones del usuario menos esta → {closed}."""
    closed = _close_others(db, user, token)
    db.commit()
    return {"closed": closed}
