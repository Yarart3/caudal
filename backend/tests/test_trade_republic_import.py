"""R.6d: la exportación de transacciones de Trade Republic se importa como la plantilla.

Todos los datos son INVENTADOS (ISIN XX…, fechas, importes, identificadores): solo copian el
formato del archivo de Trade Republic (columnas, comas, decimales con punto, signos).
"""

import pytest

from tests.test_investments_import_api import add_product, saved_operations, upload

HEADER = (
    "datetime,date,account_type,category,type,asset_class,name,symbol,shares,price,amount,fee,"
    "tax,currency,original_amount,original_currency,fx_rate,description,transaction_id,"
    "counterparty_name,counterparty_iban,payment_reference,mcc_code"
)


def tr_csv(*lines: str) -> bytes:
    return ("\N{ZERO WIDTH NO-BREAK SPACE}" + "\n".join([HEADER, *lines])).encode("utf-8")


def line(
    day: str,
    category: str,
    kind: str,
    asset: str,
    name: str,
    symbol: str,
    shares: str,
    price: str,
    amount: str,
    fee: str = "",
    tax: str = "",
    extra: str = ",,",
    n: int = 1,
) -> str:
    return (
        f"{day}T10:00:00.000Z,{day},DEFAULT,{category},{kind},{asset},{name},{symbol},{shares},"
        f"{price},{amount},{fee},{tax},EUR,{extra},Descripción inventada,id-inventado-{n},,,,"
    )


LINES = (
    # Compra: amount = participaciones × precio (sin comisión); la comisión va aparte y negativa
    line(
        "2025-03-03",
        "TRADING",
        "BUY",
        "FUND",
        "ETF Inventado",
        "XX0000000001",
        "2.0000000000",
        "27.680000",
        "-55.360000",
        "-1.00",
        n=1,
    ),  # fmt: skip
    # Plan de inversión sin comisión, con 10 decimales (los dos últimos, ceros)
    line(
        "2025-04-01",
        "TRADING",
        "BUY",
        "FUND",
        "ETF Inventado",
        "XX0000000001",
        "1.2345678900",
        "40.500000",
        "-50.000000",
        n=2,
    ),  # fmt: skip
    # Cripto: el symbol es el ticker
    line(
        "2025-04-02",
        "TRADING",
        "BUY",
        "CRYPTO",
        "Moneda Inventada",
        "XXC",
        "0.0010000000",
        "10000.000000",
        "-10.000000",
        "-1.00",
        n=3,
    ),  # fmt: skip
    # Venta: shares y fee en negativo; amount positivo
    line(
        "2025-06-02",
        "TRADING",
        "SELL",
        "FUND",
        "ETF Inventado",
        "XX0000000001",
        "-1.0000000000",
        "45.000000",
        "45.000000",
        "-1.00",
        n=4,
    ),  # fmt: skip
    # Dividendo pagado en dólares: amount ya está en euros
    line(
        "2025-06-15",
        "CASH",
        "DIVIDEND",
        "FUND",
        "ETF Inventado",
        "XX0000000001",
        "2.2345678900",
        "",
        "0.800000",
        extra="0.90,USD,1.125000",
        n=5,
    ),  # fmt: skip
    # Lo que se ignora: cambio de depósito (sale y vuelve), intereses, tarjeta, Saveback, ingreso
    line(
        "2025-07-01",
        "DELIVERY",
        "MIGRATION",
        "FUND",
        "ETF Inventado",
        "XX0000000001",
        "-2.2345678900",
        "40.000000",
        "",
        n=6,
    ),  # fmt: skip
    line(
        "2025-07-01",
        "DELIVERY",
        "MIGRATION",
        "FUND",
        "ETF Inventado",
        "XX0000000001",
        "2.2345678900",
        "40.000000",
        "",
        n=7,
    ),  # fmt: skip
    line("2025-07-31", "CASH", "INTEREST_PAYMENT", "", "", "", "", "", "3.50", tax="-0.67", n=8),
    line("2025-08-01", "CASH", "CARD_TRANSACTION", "", "", "", "", "", "-12.30", n=9),
    line(
        "2025-08-02",
        "CASH",
        "BENEFITS_SAVEBACK",
        "",
        "",
        "XX0000000001",
        "",
        "",
        "1.50",
        tax="-0.10",
        n=10,
    ),  # fmt: skip
    line("2025-02-28", "CASH", "TRANSFER_INSTANT_INBOUND", "", "", "", "", "", "500.00", n=11),
)


@pytest.fixture
def tr(login) -> dict:
    client = login("gerard")
    account = client.post("/api/accounts", json={"name": "Trade Republic", "kind": "mixed"})
    add_product("gerard", "ETF Inventado", "XX0000000001", "XXET.DE", "XXET")
    add_product("gerard", "Moneda Inventada", None, "XXC-EUR", "", kind="crypto")
    return {"client": client, "account": account.json()["id"]}


def test_preview_reads_only_the_stock_operations(tr: dict) -> None:
    body = upload(tr, tr_csv(*LINES), name="Exportación de transacción.csv").json()
    assert body["errors"] == []
    assert (body["read"], body["new"], body["saved"]) == (5, 5, False)
    assert [
        (o["date"], o["kind"], o["product_name"], o["shares"], o["amount_eur"], o["fee_eur"])
        for o in body["operations"]
    ] == [
        ("2025-03-03", "buy", "ETF Inventado", "2.00000000", "56.36", "1.00"),
        ("2025-04-01", "buy", "ETF Inventado", "1.23456789", "50.00", None),
        ("2025-04-02", "buy", "Moneda Inventada", "0.00100000", "11.00", "1.00"),
        ("2025-06-02", "sell", "ETF Inventado", "1.00000000", "44.00", "1.00"),
        ("2025-06-15", "dividend", "ETF Inventado", "0", "0.80", None),
    ]
    assert saved_operations(tr) == []


def test_confirm_and_import_twice(tr: dict) -> None:
    assert upload(tr, tr_csv(*LINES), confirm=True).json()["saved"] is True
    assert len(saved_operations(tr)) == 5
    again = upload(tr, tr_csv(*LINES), confirm=True).json()
    assert (again["new"], again["duplicates"]) == (0, 5)
    assert len(saved_operations(tr)) == 5


def test_shares_with_more_than_8_decimals_are_an_error(tr: dict) -> None:
    bad = line("2025-03-03", "TRADING", "BUY", "FUND", "ETF Inventado", "XX0000000001",
               "1.2345678912", "40.000000", "-49.380000")  # fmt: skip
    body = upload(tr, tr_csv(bad)).json()
    assert "más de 8 decimales" in body["errors"][0]["message"]


def test_unknown_security_type_is_an_error_and_saves_nothing(tr: dict) -> None:
    odd = line("2025-03-04", "TRADING", "SPLIT", "FUND", "ETF Inventado", "XX0000000001",
               "1.0000000000", "10.000000", "")  # fmt: skip
    body = upload(tr, tr_csv(*LINES, odd), confirm=True).json()
    assert body["saved"] is False
    assert "SPLIT" in body["errors"][0]["message"]
    assert saved_operations(tr) == []


def test_missing_product_names_it(tr: dict) -> None:
    other = line("2025-03-03", "TRADING", "BUY", "STOCK", "Acción Inventada", "XX0000000099",
                 "1.0000000000", "10.000000", "-10.000000", "-1.00")  # fmt: skip
    message = upload(tr, tr_csv(other)).json()["errors"][0]["message"]
    assert "«XX0000000099» (Acción Inventada)" in message


def test_cannot_import_into_another_users_account(tr: dict, login) -> None:
    padres = login("padres")
    theirs = padres.post("/api/accounts", json={"name": "Su broker", "kind": "mixed"})
    assert upload(tr, tr_csv(*LINES), account=theirs.json()["id"]).status_code == 404
