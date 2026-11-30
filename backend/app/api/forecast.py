"""Previsión del gasto del usuario de la sesión: GET /api/forecast (Fase 5).

`month=AAAA-MM` es el mes en que se basa (la previsión es para el **siguiente**). Sin él, el
mes del último movimiento, como los paneles.
"""

from dataclasses import asdict
from datetime import date
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.auth.deps import current_user
from app.dashboard.service import resolve_month
from app.db import get_db
from app.forecast import forecast_next_month
from app.models import User

router = APIRouter(prefix="/api/forecast", tags=["forecast"])


class ForecastRecurringOut(BaseModel):
    description: str
    amount: Decimal
    date: date
    category_name: str


class ForecastCategoryOut(BaseModel):
    category_id: int | None
    name: str
    color: str
    amount: Decimal


class ForecastOut(BaseModel):
    month: str
    based_on: list[str]
    recurring_total: Decimal
    variable_average: Decimal
    total: Decimal
    recurring: list[ForecastRecurringOut]
    categories: list[ForecastCategoryOut]


@router.get("")
def get_forecast(
    month: str | None = None, user: User = Depends(current_user), db: Session = Depends(get_db)
) -> ForecastOut:
    """Previsión del gasto del mes siguiente al elegido: recurrentes + media de 3 meses."""
    try:
        first_day = resolve_month(db, user.id, month)
    except ValueError as error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(error)) from None
    return ForecastOut(**asdict(forecast_next_month(db, user.id, first_day)))
