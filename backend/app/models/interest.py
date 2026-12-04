"""Intereses estimados de una cuenta (R.6o): el fondo monetario de Wise rinde cada día sin
apuntar movimientos, así que Caudal los estima con el interés anual que pone el usuario y se
ajustan con el saldo real que enseña el banco."""

from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Numeric,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class InterestRate(Base):
    """Interés anual (en %, «2.320» = 2,32 %) desde una fecha, hasta el siguiente."""

    __tablename__ = "interest_rates"
    __table_args__ = (
        UniqueConstraint("account_id", "start_date"),
        CheckConstraint("rate >= 0 AND rate <= 50", name="rate"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    account_id: Mapped[int] = mapped_column(
        ForeignKey("accounts.id", ondelete="CASCADE"), index=True
    )
    start_date: Mapped[date] = mapped_column(Date)
    rate: Mapped[Decimal] = mapped_column(Numeric(6, 3))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class InterestAdjustment(Base):
    """Saldo real de la cuenta un día (el que enseña la app del banco). Lo que no explican los
    movimientos, hasta ese día, son intereses."""

    __tablename__ = "interest_adjustments"
    __table_args__ = (UniqueConstraint("account_id", "date"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    account_id: Mapped[int] = mapped_column(
        ForeignKey("accounts.id", ondelete="CASCADE"), index=True
    )
    date: Mapped[date] = mapped_column(Date)
    real_balance: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
