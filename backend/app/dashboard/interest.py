"""Intereses estimados de una cuenta, día a día (R.6o).

El fondo monetario de Wise rinde cada día y no apunta ningún movimiento: la app del banco
enseña más dinero que el extracto. Caudal lo estima así, para cada día d:

    I(d) = I(d−1) + max(0, saldo(d−1) + I(d−1)) × ((1 + t(d)/100)^(1/365) − 1)

- saldo(d) es el de los movimientos (sin intereses) al final del día d;
- t(d) es el interés anual (en %) del periodo que incluye d (0 antes del primero);
- un día con ajuste (el saldo real R que enseña el banco), I(d) = R − saldo(d): lo que no
  explican los movimientos son intereses. Desde ahí se sigue estimando.

Cada día cuenta desde las 00:00 (hora de Madrid): hoy ya está sumado. Todo con Decimal.
"""

from bisect import bisect_right
from collections.abc import Callable
from datetime import date, timedelta
from decimal import Decimal

ZERO = Decimal(0)
ONE = Decimal(1)
YEAR = Decimal(365)


def daily_factor(rate: Decimal) -> Decimal:
    """Interés de un día con un interés anual `rate` en % (compuesto: 365 días = `rate`)."""
    if rate <= 0:
        return ZERO
    return (ONE + rate / 100) ** (ONE / YEAR) - ONE


class AccruedInterest:
    """Intereses acumulados de una cuenta hasta cada día (se calcula una vez, hasta hoy)."""

    def __init__(
        self,
        rates: list[tuple[date, Decimal]],
        adjustments: list[tuple[date, Decimal]],
        base: Callable[[date], Decimal],
        today: date,
    ):
        self._rate_days = sorted(rates)
        self._starts = [d for d, _ in self._rate_days]
        self._factors = [daily_factor(r) for _, r in self._rate_days]
        self._adjust = dict(adjustments)
        self._base = base
        self._today = today
        days = [d for d, _ in self._rate_days] + list(self._adjust)
        self._start = min(days) if days else None
        self._values: list[Decimal] | None = None

    def _factor(self, day: date) -> Decimal:
        position = bisect_right(self._starts, day)
        return self._factors[position - 1] if position else ZERO

    def _compute(self, start: date) -> list[Decimal]:
        values: list[Decimal] = []
        accrued = ZERO
        day = start
        previous = self._base(day - timedelta(days=1))
        while day <= self._today:
            factor = self._factor(day)
            if factor:
                accrued += max(ZERO, previous + accrued) * factor
            previous = self._base(day)
            if day in self._adjust:
                accrued = self._adjust[day] - previous
            values.append(accrued)
            day += timedelta(days=1)
        return values

    def at(self, day: date) -> Decimal:
        """Intereses acumulados al final del día (un día futuro cuenta como hoy)."""
        if self._start is None or day < self._start:
            return ZERO
        if self._values is None:
            self._values = self._compute(self._start)
        if not self._values:
            return ZERO  # todo empieza después de hoy
        index = (min(day, self._today) - self._start).days
        return self._values[min(index, len(self._values) - 1)]


NO_INTEREST = AccruedInterest([], [], lambda _: ZERO, date.min)
