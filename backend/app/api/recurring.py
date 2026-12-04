"""Pagos recurrentes del usuario de la sesión: GET /api/recurring.

`month=AAAA-MM` es opcional: sin él, el mes del último movimiento (como los paneles).
Los detectados más los apuntados a mano (R.6o), que se gestionan en /api/recurring/manual
(POST, PATCH /{id}, DELETE /{id}). La cuenta y la categoría tienen que ser del usuario.
Un detectado se oculta con POST /api/recurring/hidden {key} (al quitarlo o al cambiarlo por uno
a mano, que lleva `replaces` con su clave); DELETE /api/recurring/hidden los vuelve a enseñar.
"""

from dataclasses import asdict
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field, StringConstraints
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.accounts import get_own_account
from app.api.categories import get_own_category
from app.auth.deps import current_user
from app.dashboard.service import resolve_month
from app.db import get_db
from app.investments.operations import TZ
from app.models import ManualRecurring, RecurringHidden, User
from app.recurring import Frequency, with_manual

router = APIRouter(prefix="/api/recurring", tags=["recurring"])


class RecurringOut(BaseModel):
    key: str
    description: str
    frequency: Frequency
    amount: Decimal
    monthly_amount: Decimal
    occurrences: int
    first_date: date
    last_date: date
    next_date: date
    detected_on: date
    is_new: bool
    category_id: int | None
    category_name: str
    category_color: str
    account_name: str
    manual_id: int | None
    account_id: int | None


class RecurringSummaryOut(BaseModel):
    month: str
    monthly_total: Decimal
    items: list[RecurringOut]
    hidden_count: int


@router.get("")
def get_recurring(
    month: str | None = None,
    account_id: int | None = None,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
) -> RecurringSummaryOut:
    """Pagos recurrentes activos al final del mes, con el total al mes."""
    try:
        first_day = resolve_month(db, user.id, month)
    except ValueError as error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(error)) from None
    if account_id is not None:
        get_own_account(db, user, account_id)  # 404 si no es suya (R.6l)
    today = datetime.now(TZ).date()
    return RecurringSummaryOut(**asdict(with_manual(db, user.id, first_day, today, account_id)))


# ---------- apuntados a mano (R.6o) ----------

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
Key = Annotated[str, StringConstraints(min_length=1, max_length=255)]
Amount = Annotated[Decimal, Field(gt=0, max_digits=12, decimal_places=2)]
NOT_FOUND = "Pago recurrente no encontrado"


class ManualIn(BaseModel):
    name: Name
    amount: Amount  # en positivo
    frequency: Literal["monthly", "annual"]
    start_date: date  # primer cobro
    account_id: int | None = None
    category_id: int | None = None


class ManualCreate(ManualIn):
    # Clave del detectado al que sustituye (al editar uno detectado): se oculta a la vez
    replaces: Key | None = None


class ManualUpdate(BaseModel):
    name: Name | None = None
    amount: Amount | None = None
    frequency: Literal["monthly", "annual"] | None = None
    start_date: date | None = None
    account_id: int | None = None
    category_id: int | None = None


class ManualOut(ManualIn):
    id: int


def _own_manual(db: Session, user: User, manual_id: int) -> ManualRecurring:
    item = db.scalar(
        select(ManualRecurring).where(
            ManualRecurring.id == manual_id, ManualRecurring.user_id == user.id
        )
    )
    if item is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail=NOT_FOUND)
    return item


def _check_links(db: Session, user: User, account_id: int | None, category_id: int | None):
    """La cuenta y la categoría, si vienen, tienen que ser del usuario (404 si no)."""
    if account_id is not None:
        get_own_account(db, user, account_id)
    if category_id is not None:
        get_own_category(db, user, category_id)


def _manual_out(item: ManualRecurring) -> ManualOut:
    return ManualOut.model_validate(item, from_attributes=True)


@router.get("/manual")
def list_manual(
    user: User = Depends(current_user), db: Session = Depends(get_db)
) -> list[ManualOut]:
    items = db.scalars(
        select(ManualRecurring)
        .where(ManualRecurring.user_id == user.id)
        .order_by(ManualRecurring.name)
    )
    return [_manual_out(i) for i in items]


@router.post("/manual", status_code=status.HTTP_201_CREATED)
def create_manual(
    body: ManualCreate, user: User = Depends(current_user), db: Session = Depends(get_db)
) -> ManualOut:
    _check_links(db, user, body.account_id, body.category_id)
    item = ManualRecurring(user_id=user.id, **body.model_dump(exclude={"replaces"}))
    db.add(item)
    if body.replaces is not None:
        _hide(db, user, body.replaces)
    db.commit()
    return _manual_out(item)


@router.patch("/manual/{manual_id}")
def update_manual(
    manual_id: int,
    body: ManualUpdate,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
) -> ManualOut:
    item = _own_manual(db, user, manual_id)
    changes = body.model_dump(exclude_unset=True)
    for field in ("name", "amount", "frequency", "start_date"):
        if field in changes and changes[field] is None:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_CONTENT, detail=f"El campo {field} no puede ir vacío"
            )
    _check_links(db, user, changes.get("account_id"), changes.get("category_id"))
    for field, value in changes.items():
        setattr(item, field, value)
    db.commit()
    return _manual_out(item)


@router.delete("/manual/{manual_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_manual(
    manual_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)
) -> Response:
    db.delete(_own_manual(db, user, manual_id))
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------- detectados ocultos (R.6o) ----------


class HiddenIn(BaseModel):
    key: Key


def _hide(db: Session, user: User, key: str) -> None:
    exists = db.scalar(
        select(RecurringHidden).where(
            RecurringHidden.user_id == user.id, RecurringHidden.key == key
        )
    )
    if exists is None:
        db.add(RecurringHidden(user_id=user.id, key=key))


@router.post("/hidden", status_code=status.HTTP_204_NO_CONTENT)
def hide_detected(
    body: HiddenIn, user: User = Depends(current_user), db: Session = Depends(get_db)
) -> Response:
    _hide(db, user, body.key)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/hidden", status_code=status.HTTP_204_NO_CONTENT)
def show_all_detected(
    user: User = Depends(current_user), db: Session = Depends(get_db)
) -> Response:
    for item in db.scalars(select(RecurringHidden).where(RecurringHidden.user_id == user.id)):
        db.delete(item)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
