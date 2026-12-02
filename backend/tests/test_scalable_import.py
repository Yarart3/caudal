"""R.6c: el CSV de transacciones de Scalable Capital se importa como la plantilla.

Todos los datos son INVENTADOS (ISIN XX…, fechas, importes, referencias): solo copian el
formato del archivo de Scalable (columnas, `;`, fechas AAAA-MM-DD, decimales con coma).
"""

import pytest

from tests.test_investments_import_api import add_product, saved_operations, upload

HEADER = (
    "date;time;status;reference;description;assetType;type;"
    "isin;shares;price;amount;fee;tax;currency"
)


def scalable_csv(*lines: str) -> bytes:
    # Con BOM, como lo descarga Scalable
    return ("\N{ZERO WIDTH NO-BREAK SPACE}" + "\n".join([HEADER, *lines])).encode("utf-8")


LINES = (
    # Compra: amount = participaciones × precio (sin comisión); la comisión va aparte
    "2025-03-03;10:15:00;Executed;REF 00000000001;ETF Inventado Mundo (Acc);Security;Buy;"
    "XX0000000001;2;27,68;-55,36;1,00;0,00;EUR",
    # Compra con 4 decimales en amount: se redondea al céntimo
    "2025-04-01;10:15:00;Executed;REF 00000000002;ETF Inventado Mundo (Acc);Security;Buy;"
    "XX0000000001;3;33,3335;-100,0005;0,99;;EUR",
    # Venta: shares en positivo; entra amount − comisión − impuesto
    "2025-06-02;16:00:00;Executed;REF 00000000003;ETF Inventado Mundo (Acc);Security;Sell;"
    "XX0000000001;1;40,00;40,00;0,99;0,00;EUR",
    # Dividendo: fila de efectivo
    "2025-06-15;08:00:00;Executed;REF 00000000004;ETF Inventado Mundo (Acc);Cash;Distribution;"
    "XX0000000001;;;0,80;;;EUR",
    # Lo que se ignora: cancelada, traspaso de depósito, ingreso y retirada de dinero
    "2025-05-01;09:00:00;Cancelled;REF 00000000005;ETF Inventado Mundo (Acc);Security;Buy;"
    "XX0000000001;0;0,00;0,00;;;EUR",
    "2025-07-01;09:00:00;Executed;SPLIT-000-inventado-out;ETF Inventado Mundo (Acc);Security;"
    "Security transfer;XX0000000001;-4;30,00;-120,00;;;EUR",
    "2025-07-03;09:00:00;Executed;SPLIT-000-inventado-in;ETF Inventado Mundo (Acc);Security;"
    "Security transfer;XX0000000001;4;30,00;120,00;;;EUR",
    "2025-02-28;12:00:00;Executed;REF 00000000006;Ingreso;Cash;Deposit;;;;500,00;;;EUR",
    "2025-08-01;12:00:00;Executed;REF 00000000007;Retirada;Cash;Withdrawal;;;;-50,00;;;EUR",
)


@pytest.fixture
def scalable(login) -> dict:
    client = login("gerard")
    account = client.post("/api/accounts", json={"name": "Scalable", "kind": "investment"})
    add_product("gerard", "ETF Inventado Mundo", "XX0000000001", "XXMU.DE", "XXMU")
    return {"client": client, "account": account.json()["id"]}


def test_preview_reads_buys_sells_and_dividends(scalable: dict) -> None:
    body = upload(scalable, scalable_csv(*LINES), name="Scalable.csv").json()
    assert body["errors"] == []
    assert (body["read"], body["new"], body["saved"]) == (4, 4, False)
    assert [
        (o["date"], o["kind"], o["shares"], o["amount_eur"], o["fee_eur"])
        for o in body["operations"]
    ] == [
        ("2025-03-03", "buy", "2.00000000", "56.36", "1.00"),  # 55,36 + 1,00
        ("2025-04-01", "buy", "3.00000000", "100.99", "0.99"),  # 100,0005 → 100,00 + 0,99
        ("2025-06-02", "sell", "1.00000000", "39.01", "0.99"),  # 40,00 − 0,99
        ("2025-06-15", "dividend", "0", "0.80", None),
    ]
    assert saved_operations(scalable) == []


def test_confirm_and_import_twice(scalable: dict) -> None:
    assert upload(scalable, scalable_csv(*LINES), confirm=True).json()["saved"] is True
    assert len(saved_operations(scalable)) == 4
    again = upload(scalable, scalable_csv(*LINES), confirm=True).json()
    assert (again["new"], again["duplicates"]) == (0, 4)
    assert len(saved_operations(scalable)) == 4


def test_missing_product_names_it(scalable: dict) -> None:
    line = (
        "2025-03-03;10:15:00;Executed;REF 1;Otro ETF Inventado (Dist);Security;Buy;"
        "XX0000000099;1;10,00;-10,00;0,99;;EUR"
    )
    body = upload(scalable, scalable_csv(line)).json()
    message = body["errors"][0]["message"]
    assert "«XX0000000099» (Otro ETF Inventado (Dist))" in message
    assert "créalo antes en Productos" in message


def test_unknown_security_type_is_an_error_and_saves_nothing(scalable: dict) -> None:
    line = (
        "2025-03-04;10:15:00;Executed;REF 9;ETF Inventado Mundo (Acc);Security;Corporate action;"
        "XX0000000001;1;10,00;10,00;;;EUR"
    )
    body = upload(scalable, scalable_csv(*LINES, line), confirm=True).json()
    assert body["saved"] is False
    assert "Corporate action" in body["errors"][0]["message"]
    assert saved_operations(scalable) == []


def test_other_currency_is_an_error(scalable: dict) -> None:
    line = (
        "2025-03-04;10:15:00;Executed;REF 9;ETF Inventado Mundo (Acc);Security;Buy;"
        "XX0000000001;1;10,00;-10,00;;;USD"
    )
    body = upload(scalable, scalable_csv(line)).json()
    assert "la moneda" in body["errors"][0]["message"]


def test_cannot_import_into_another_users_account(scalable: dict, login) -> None:
    padres = login("padres")
    theirs = padres.post("/api/accounts", json={"name": "Su broker", "kind": "investment"})
    res = upload(scalable, scalable_csv(*LINES), account=theirs.json()["id"])
    assert res.status_code == 404
