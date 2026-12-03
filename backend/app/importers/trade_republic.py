"""CSV de «Exportar transacciones» de Trade Republic (perfil → Extractos de cuenta; R.6d).

Formato (visto en un archivo real sin mirar sus datos; los tests usan uno inventado): separado
por comas, con decimales con punto y sin separador de miles. Columnas:
`datetime,date,account_type,category,type,asset_class,name,symbol,shares,price,amount,fee,tax,
currency,original_amount,original_currency,fx_rate,description,transaction_id,…`.
`symbol` es el ISIN, o el ticker en las criptomonedas (BTC, ETH…).

Solo se leen las operaciones de bolsa (el efectivo, los intereses y la tarjeta se llevan en
Movimientos, DISENO §6.3):

- **BUY:** `amount` es negativo y es solo participaciones × precio; `fee` va aparte, también en
  negativo. Importe en Caudal = `|amount| + |fee| + |tax|`.
- **SELL:** `shares` y `fee` vienen en negativo; `amount` (positivo) es participaciones × precio.
  Importe = `amount − |fee| − |tax|`.
- **DIVIDEND:** `amount` es lo que entró, ya en euros (si se pagó en dólares, viene también en
  `original_amount`). `shares` son las que tenías ese día: no se usan.
- **Se ignoran:** `MIGRATION` (Trade Republic cambia los títulos de depósito: salen y vuelven a
  entrar, y se anulan) y todo lo que es dinero: ingresos, retiradas, intereses, tarjeta, regalos
  y Saveback (el bono entra como dinero; la compra que paga sale aparte como BUY).
- Un tipo desconocido en una fila con valor (`TRADING`, `DELIVERY` o con `symbol`) es un error:
  mejor parar que inventar.

`shares` trae hasta 10 decimales y Caudal guarda 8: se redondea, y si al redondear se pierde algo
la fila da error. `amount` trae hasta 6 decimales: se redondea al céntimo.
"""

import re
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation
from typing import Any

from app.importers.base import Row, RowError, UnreadableValueError, normalize_text, row_error, show
from app.importers.plantilla_inversiones import TemplateOperation, parse_template_date

HEADERS = (
    "datetime",
    "date",
    "category",
    "type",
    "asset_class",
    "name",
    "symbol",
    "shares",
    "amount",
    "fee",
    "tax",
    "currency",
    "transaction_id",
)
CENT = Decimal("0.01")
SHARES = Decimal("1e-8")
IGNORED = {"MIGRATION"}  # cambios de depósito que se anulan (ver arriba)
SECURITY_CATEGORIES = {"TRADING", "DELIVERY"}
_DOT_NUMBER = re.compile(r"^[-+]?\d+(\.\d+)?$")
WHAT = {
    "date": "la fecha",
    "currency": "la moneda",
    "symbol": "el ISIN o ticker",
    "shares": "las participaciones",
    "amount": "el importe",
    "fee": "la comisión",
    "tax": "el impuesto",
}


def is_trade_republic(headers: dict[str, int]) -> bool:
    """¿Es la exportación de Trade Republic? Por sus columnas (en minúsculas)."""
    return all(name in headers for name in HEADERS)


def _number(value: Any) -> Decimal:
    """Número con punto decimal y signo (-12.500000). Vacío = 0. Nunca hay miles."""
    text = show(value).strip()
    if not text:
        return Decimal(0)
    if not _DOT_NUMBER.match(text):
        raise UnreadableValueError("no es un número")
    try:
        return Decimal(text)
    except InvalidOperation:
        raise UnreadableValueError("no es un número") from None


def _shares(value: Any) -> Decimal:
    number = abs(_number(value))
    rounded = number.quantize(SHARES, ROUND_HALF_UP)
    if rounded != number:
        raise UnreadableValueError("tiene más de 8 decimales")
    return rounded


def parse_trade_republic(rows: list[Row], errors: list[RowError]) -> list[TemplateOperation]:
    """Convierte las filas de bolsa en operaciones, como si vinieran de la plantilla."""
    operations = []
    for row in rows:
        movement = normalize_text(show(row.get("type")))
        category = normalize_text(show(row.get("category")))
        has_security = bool(show(row.get("symbol")).strip())
        if movement in IGNORED:
            continue
        if movement not in ("BUY", "SELL", "DIVIDEND"):
            if category in SECURITY_CATEGORIES:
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
            continue  # dinero: ingresos, intereses, tarjeta, Saveback…
        if not has_security and movement == "DIVIDEND":
            continue  # por si algún día un dividendo llega sin valor: no se puede asignar

        column = "date"
        try:
            day = parse_template_date(row.get("date"))
            column = "currency"
            if normalize_text(show(row.get("currency"))) not in ("EUR", ""):
                raise UnreadableValueError("Caudal solo lee operaciones en euros")
            column = "symbol"
            symbol = show(row.get("symbol")).strip().upper()
            if not symbol:
                raise UnreadableValueError("está vacío")
            column = "shares"
            shares = _shares(row.get("shares")) if movement != "DIVIDEND" else Decimal(0)
            column = "amount"
            amount = abs(_number(row.get("amount")))
            column = "fee"
            fee = abs(_number(row.get("fee")))
            column = "tax"
            tax = abs(_number(row.get("tax")))
        except UnreadableValueError as problem:
            errors.append(row_error(row.number, column, row.get(column), WHAT[column], problem))
            continue

        if movement == "BUY":
            kind, total = "buy", amount + fee + tax
        elif movement == "SELL":
            kind, total = "sell", amount - fee - tax
        else:
            kind, total = "dividend", amount
        fee_eur = fee.quantize(CENT, ROUND_HALF_UP)
        operations.append(
            TemplateOperation(
                row=row.number,
                date=day,
                identifier=symbol,
                kind=kind,
                shares=shares,
                amount_eur=total.quantize(CENT, ROUND_HALF_UP),
                fee_eur=fee_eur if fee_eur > 0 else None,
                name=show(row.get("name")).strip(),
            )
        )
    return operations
