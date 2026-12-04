"""Pagos recurrentes apuntados a mano (R.6o): los que la detección no ve (todavía no hay 3
meses de extractos, o se pagan desde una cuenta que no se importa)."""

from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Numeric,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class ManualRecurring(Base):
    __tablename__ = "manual_recurring"
    __table_args__ = (
        CheckConstraint("amount > 0", name="amount"),
        CheckConstraint("frequency IN ('monthly', 'annual')", name="frequency"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(80))
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2))  # en positivo
    frequency: Mapped[str] = mapped_column(String(10))
    start_date: Mapped[date] = mapped_column(Date)  # primer cobro (marca el día del mes)
    account_id: Mapped[int | None] = mapped_column(
        ForeignKey("accounts.id", ondelete="SET NULL"), index=True
    )
    category_id: Mapped[int | None] = mapped_column(
        ForeignKey("categories.id", ondelete="SET NULL")
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class RecurringHidden(Base):
    """Un pago recurrente detectado que el usuario ha quitado o ha cambiado por uno a mano
    (R.6o): por su concepto normalizado (`group_key`), ya no se enseña ni se cuenta."""

    __tablename__ = "recurring_hidden"
    __table_args__ = (UniqueConstraint("user_id", "key"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    key: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
