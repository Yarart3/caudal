"""Datos de los paneles: GET /api/dashboard/net-worth y /api/dashboard/cashflow.

`month=AAAA-MM` es opcional: sin él, el mes del último movimiento del usuario.
"""

from dataclasses import asdict
from datetime import date
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.accounts import get_own_account
from app.auth.deps import current_user
from app.dashboard import service
from app.db import get_db
from app.models import User

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


class AccountBalanceOut(BaseModel):
    id: int
    name: str
    kind: str
    liquidity_type: str
    balance: Decimal
    invested: Decimal
    interest: Decimal


class NetWorthMonthOut(BaseModel):
    month: str
    liquidity: Decimal
    investments: Decimal


class NetWorthOut(BaseModel):
    month: str
    net_worth: Decimal
    liquidity: Decimal
    investments: Decimal
    investments_gain: Decimal
    savings: Decimal
    savings_rate: int | None
    accounts: list[AccountBalanceOut]
    by_type: dict[str, Decimal]
    investments_by_kind: dict[str, Decimal]
    history: list[NetWorthMonthOut]


class CashflowMonthOut(BaseModel):
    month: str
    income: Decimal
    expense: Decimal


class CategorySpendOut(BaseModel):
    category_id: int | None
    name: str
    color: str
    amount: Decimal


class CashflowOut(BaseModel):
    month: str
    cash_total: Decimal
    income: Decimal
    expense: Decimal
    savings: Decimal
    savings_rate: int | None
    year_savings: Decimal
    previous_expense: Decimal
    expense_change: int | None
    history: list[CashflowMonthOut]
    by_category: list[CategorySpendOut]
    income_by_category: list[CategorySpendOut]


def _month(db: Session, user: User, month: str | None) -> date:
    try:
        return service.resolve_month(db, user.id, month)
    except ValueError as error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(error)) from None


@router.get("/net-worth")
def get_net_worth(
    month: str | None = None,
    account_id: int | None = None,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
) -> NetWorthOut:
    """Pestaña Patrimonio: indicadores, saldo e invertido de cada cuenta, reparto y evolución a
    12 meses. Las inversiones se valoran al final del mes (o hoy, si no ha acabado). Con
    `account_id` (R.6o), solo esa cuenta (404 si no es suya)."""
    if account_id is not None:
        get_own_account(db, user, account_id)
    first_day = _month(db, user, month)
    return NetWorthOut(**asdict(service.net_worth(db, user.id, first_day, account_id)))


@router.get("/cashflow")
def get_cashflow(
    month: str | None = None,
    account_id: int | None = None,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
) -> CashflowOut:
    """Pestaña Movimientos: indicadores, ingresos vs gastos a 12 meses y gasto por categoría.
    Sin transferencias internas. Con `account_id`, solo esa cuenta (R.6k; 404 si no es suya)."""
    if account_id is not None:
        get_own_account(db, user, account_id)
    first_day = _month(db, user, month)
    return CashflowOut(**asdict(service.cashflow(db, user.id, first_day, account_id)))
