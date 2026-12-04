"""Ajustes → Intereses (R.6o): interés anual de una cuenta por periodos y ajustes al saldo real.

GET    /api/accounts/{id}/interest                    → periodos, ajustes y cómo va hoy
POST   /api/accounts/{id}/interest/rates              {start_date, rate}: crea o sustituye
DELETE /api/accounts/{id}/interest/rates/{rate_id}
POST   /api/accounts/{id}/interest/adjustments        {date?, real_balance}: crea o sustituye
DELETE /api/accounts/{id}/interest/adjustments/{adjustment_id}

Solo las cuentas del usuario (404 si es de otro). Los intereses no son movimientos: solo
suben el saldo (app/dashboard/interest.py).
"""

import datetime as dt
from datetime import date, datetime
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.accounts import get_own_account
from app.auth.deps import current_user
from app.dashboard.service import account_interest
from app.db import get_db
from app.investments.operations import TZ
from app.models import Account, InterestAdjustment, InterestRate, User

router = APIRouter(prefix="/api/accounts/{account_id}/interest", tags=["interest"])

Rate = Annotated[Decimal, Field(ge=0, le=50, max_digits=6, decimal_places=3)]
Money = Annotated[Decimal, Field(max_digits=12, decimal_places=2)]


class RateIn(BaseModel):
    start_date: date
    rate: Rate


class RateOut(RateIn):
    id: int


class AdjustmentIn(BaseModel):
    date: dt.date | None = None  # sin fecha: hoy
    real_balance: Money


class AdjustmentOut(BaseModel):
    id: int
    date: dt.date
    real_balance: Decimal


class InterestOut(BaseModel):
    rates: list[RateOut]  # del más reciente al más antiguo
    adjustments: list[AdjustmentOut]  # del más reciente al más antiguo
    today: dt.date
    balance: Decimal  # hoy, solo movimientos
    interest: Decimal  # hoy, intereses estimados
    total: Decimal  # balance + interest


def _today() -> date:
    return datetime.now(TZ).date()


def _out(db: Session, account: Account) -> InterestOut:
    today = _today()
    rates = db.scalars(
        select(InterestRate)
        .where(InterestRate.account_id == account.id)
        .order_by(InterestRate.start_date.desc())
    )
    adjustments = db.scalars(
        select(InterestAdjustment)
        .where(InterestAdjustment.account_id == account.id)
        .order_by(InterestAdjustment.date.desc())
    )
    now = account_interest(db, account, today)
    return InterestOut(
        rates=[RateOut(id=r.id, start_date=r.start_date, rate=r.rate) for r in rates],
        adjustments=[
            AdjustmentOut(id=a.id, date=a.date, real_balance=a.real_balance) for a in adjustments
        ],
        today=today,
        balance=now.balance,
        interest=now.interest,
        total=now.balance + now.interest,
    )


@router.get("")
def get_interest(
    account_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)
) -> InterestOut:
    return _out(db, get_own_account(db, user, account_id))


@router.post("/rates")
def put_rate(
    account_id: int,
    body: RateIn,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
) -> InterestOut:
    account = get_own_account(db, user, account_id)
    existing = db.scalar(
        select(InterestRate).where(
            InterestRate.account_id == account.id, InterestRate.start_date == body.start_date
        )
    )
    if existing is None:
        db.add(InterestRate(account_id=account.id, start_date=body.start_date, rate=body.rate))
    else:
        existing.rate = body.rate
    db.commit()
    return _out(db, account)


@router.delete("/rates/{rate_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_rate(
    account_id: int,
    rate_id: int,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
) -> Response:
    account = get_own_account(db, user, account_id)
    rate = db.scalar(
        select(InterestRate).where(
            InterestRate.id == rate_id, InterestRate.account_id == account.id
        )
    )
    if rate is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Interés no encontrado")
    db.delete(rate)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/adjustments")
def put_adjustment(
    account_id: int,
    body: AdjustmentIn,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
) -> InterestOut:
    account = get_own_account(db, user, account_id)
    day = body.date or _today()
    if day > _today():
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="El saldo real tiene que ser de hoy o de un día pasado",
        )
    existing = db.scalar(
        select(InterestAdjustment).where(
            InterestAdjustment.account_id == account.id, InterestAdjustment.date == day
        )
    )
    if existing is None:
        db.add(InterestAdjustment(account_id=account.id, date=day, real_balance=body.real_balance))
    else:
        existing.real_balance = body.real_balance
    db.commit()
    return _out(db, account)


@router.delete("/adjustments/{adjustment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_adjustment(
    account_id: int,
    adjustment_id: int,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
) -> Response:
    account = get_own_account(db, user, account_id)
    adjustment = db.scalar(
        select(InterestAdjustment).where(
            InterestAdjustment.id == adjustment_id, InterestAdjustment.account_id == account.id
        )
    )
    if adjustment is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Ajuste no encontrado")
    db.delete(adjustment)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
