"""CSV de transacciones de Scalable Capital (Broker → Transacciones → Exportar; R.6c).

Formato (visto en un archivo real sin mirar sus datos; los tests usan uno inventado):
`date;time;status;reference;description;assetType;type;isin;shares;price;amount;fee;tax;currency`,
separado por `;`, fechas `AAAA-MM-DD` y decimales con coma.

Cómo se lee cada fila (solo las `Executed`; las canceladas se saltan):

- **Buy:** `amount` es negativo y es solo participaciones × precio. La comisión va aparte en
  `fee`. En Caudal, el importe de una compra es lo que salió con la comisión incluida:
  `|amount| + fee + tax`.
- **Sell:** `shares` viene en **positivo**, y `amount` es participaciones × precio. Lo que entró
  es `amount − fee − tax`.
- **Distribution:** dividendo. Es una fila de efectivo (`assetType` = `Cash`) y `amount` es lo
  que entró en la cuenta.
- **Se ignoran:** `Security transfer` (Scalable cambia los títulos de depósito: salen un día y
  vuelven a entrar otro, y se anulan), y los movimientos de efectivo que no son de un valor
  (`Deposit`, `Withdrawal`, intereses…): la cuenta de Scalable en Caudal es solo de inversión.
- Un tipo desconocido **de un valor** es un error de esa fila: mejor parar que inventar.

`amount` puede traer hasta 4 decimales: se redondea al céntimo.
"""

from decimal import ROUND_HALF_UP, Decimal
from typing import Any

from app.importers.base import Row, RowError, UnreadableValueError, normalize_text, row_error, show
from app.importers.plantilla_inversiones import (
    TemplateOperation,
    parse_number,
    parse_template_date,
)

HEADERS = (
    "date",
    "time",
    "status",
    "reference",
    "description",
    "assettype",
    "type",
    "isin",
    "shares",
    "price",
    "amount",
    "fee",
    "tax",
    "currency",
)
CENT = Decimal("0.01")
IGNORED = {"SECURITY TRANSFER"}  # tipos de un valor que no son operaciones (ver arriba)
# Cómo se nombra cada columna en los mensajes de error
WHAT = {
    "date": "la fecha",
    "currency": "la moneda",
    "isin": "el ISIN",
    "shares": "las participaciones",
    "amount": "el importe",
    "fee": "la comisión",
    "tax": "el impuesto",
}


def is_scalable(headers: dict[str, int]) -> bool:
    """¿Es el CSV de Scalable? Por sus columnas (en minúsculas, como las da `_csv_rows`)."""
    return all(name in headers for name in HEADERS)


def _number(value: Any, decimals: int) -> Decimal:
    """Número con signo (-56,36), con como mucho `decimals` decimales. Vacío = 0."""
    text = "".join(show(value).split())
    if not text:
        return Decimal(0)
    negative = text.startswith("-")
    number = parse_number(text.removeprefix("-").removeprefix("+"), decimals)
    return -number if negative else number


def parse_scalable(rows: list[Row], errors: list[RowError]) -> list[TemplateOperation]:
    """Convierte las filas en operaciones, como si vinieran de la plantilla de Caudal."""
    operations = []
    for row in rows:
        status = normalize_text(show(row.get("status")))
        if status != "EXECUTED":
            continue  # canceladas, pendientes…
        movement = normalize_text(show(row.get("type")))
        is_security = normalize_text(show(row.get("assettype"))) == "SECURITY"
        if movement in IGNORED:
            continue
        if movement not in ("BUY", "SELL", "DISTRIBUTION"):
            if is_security:
                errors.append(
                    row_error(
                        row.number,
                        "type",
                        row.get("type"),
                        "el tipo de operación",
                        UnreadableValueError(
                            "Caudal todavía no sabe leer este tipo: pásale a Claude una fila "
                            "de ejemplo inventada"
                        ),
                    )
                )
            continue  # Deposit, Withdrawal… : dinero, no inversiones

        column = "date"
        try:
            day = parse_template_date(row.get("date"))
            column = "currency"
            if normalize_text(show(row.get("currency"))) not in ("EUR", ""):
                raise UnreadableValueError("Caudal solo lee operaciones en euros")
            column = "isin"
            isin = show(row.get("isin")).strip().upper()
            if not isin:
                raise UnreadableValueError("está vacío")
            column = "shares"
            shares = abs(_number(row.get("shares"), 8))
            column = "amount"
            amount = abs(_number(row.get("amount"), 8))
            column = "fee"
            fee = abs(_number(row.get("fee"), 8))
            column = "tax"
            tax = abs(_number(row.get("tax"), 8))
        except UnreadableValueError as problem:
            errors.append(row_error(row.number, column, row.get(column), WHAT[column], problem))
            continue

        if movement == "BUY":
            kind, total = "buy", amount + fee + tax
        elif movement == "SELL":
            kind, total = "sell", amount - fee - tax
        else:
            kind, total, shares = "dividend", amount, Decimal(0)
        fee_eur = fee.quantize(CENT, ROUND_HALF_UP)
        operations.append(
            TemplateOperation(
                row=row.number,
                date=day,
                identifier=isin,
                kind=kind,
                shares=shares,
                amount_eur=total.quantize(CENT, ROUND_HALF_UP),
                fee_eur=fee_eur if fee_eur > 0 else None,
                name=show(row.get("description")).strip(),
            )
        )
    return operations
