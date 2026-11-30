# Fase 5 · Extras

> **Versión:** `0.8.0` (se pondrá al cerrar la R y la 4) · **Fechas:** 2026-11-26 y 2026-11-30 · **Estado:** ✅ terminada (5.1 a 5.8), salvo la multidivisa en Wise, aplazada

Gerard decidió (2026-11-26) adelantar a la Fase 4 los extras que **no dependen de los padres**, mientras él hace la R.4 y la R.5 con sus datos reales. Eligió: notas y etiquetas, deshacer importación, exportar, tema oscuro y «solo largo plazo». El 2026-11-30 Gerard dejó **en pausa la Fase 4** (primero quiere usar lo suyo) y pidió terminar lo que quedaba de la 5: previsión del gasto, ganancias realizadas por año y sugerencias de categoría. Para las sugerencias, en lugar de un modelo local (Ollama), un **clasificador Naive Bayes propio**, que no gasta RAM ni hay que instalar. La multidivisa en Wise queda aplazada (necesita un extracto de ejemplo en otra divisa).

---

## Índice

1. [Resumen y estado](#1-resumen-y-estado)
2. [Decisiones de la fase](#2-decisiones-de-la-fase)
3. [Archivos nuevos y cambiados](#3-archivos-nuevos-y-cambiados)
4. [Cómo se probó](#4-cómo-se-probó)
5. [Problemas encontrados y cómo se resolvieron](#5-problemas-encontrados-y-cómo-se-resolvieron)
6. [Criterios de "hecho"](#6-criterios-de-hecho)
7. [Apuntes para aprender](#7-apuntes-para-aprender)
8. [Chuleta de comandos y glosario](#8-chuleta-de-comandos-y-glosario)

---

## 1. Resumen y estado

| Parte | Qué | Commit | Estado |
|---|---|---|---|
| — | Documentación alineada con la Fase R y plan de la Fase 5 | `docs: align design doc with phase R and plan early phase 5 extras (phase R)` | ✅ |
| 5.1 | Notas y etiquetas en los movimientos (migración `0009`) | `add notes and tags to transactions (phase 5, step 5.1)` | ✅ |
| 5.2 | Historial de importaciones y deshacer (migración `0010`) | `add import history and undo import (phase 5, step 5.2)` | ✅ |
| 5.3 | Exportar a Excel e «Imprimir / PDF» | `add excel export of transactions and print styles (phase 5, step 5.3)` | ✅ |
| 5.4 | Tema oscuro y Ajustes → Apariencia | `add dark theme with appearance setting (phase 5, step 5.4)` | ✅ |
| 5.5 | «Solo largo plazo» en Inversiones | `add long-term only filter to investments (phase 5, step 5.5)` | ✅ |
| — | Cierre de la parte adelantada: documentación | `docs: close early part of phase 5` | ✅ |
| 5.6 | Sugerencias de categoría con Naive Bayes | `add category suggestions learned from categorized transactions (phase 5, step 5.6)` | ✅ |
| 5.7 | Previsión del gasto del mes siguiente | `add next month spending forecast (phase 5, step 5.7)` | ✅ |
| 5.8 | Ganancias realizadas por año | `add realized gains by year to investments (phase 5, step 5.8)` | ✅ |
| — | Cierre de la fase: documentación | `docs: close phase 5` | ✅ |

**Tests:** 723 al cerrar la parte adelantada (30 nuevos); **763** al cerrar la fase (25 nuevos en la 5.6 a 5.8, más los 15 de la 4.1). ruff, ESLint, Prettier y el build, sin avisos. Pantallas revisadas en Chromium, en claro, en oscuro, en el móvil y en la vista de impresión.

---

## 2. Decisiones de la fase

### Notas y etiquetas (5.1)
- **Etiquetas como lista dentro del movimiento** (`ARRAY(String(30))` con índice GIN) y no con dos tablas (`tags` + `transaction_tags`). Para etiquetar, filtrar y contar basta; renombrar una etiqueta en todos los movimientos sería más fácil con tablas, pero no hace falta todavía.
- **Limpieza al guardar:** se quitan los espacios de más y las repetidas sin mirar mayúsculas, y si ya usas «Viaje», escribir «VIAJE» guarda «Viaje». Máximo 10 por movimiento y 30 caracteres cada una.
- El buscador (`q`) mira también en la nota.

### Deshacer importación (5.2)
- Se registran solo las importaciones que traen algo nuevo. **No se guarda el nombre del archivo**: el de Wise lleva el número del extracto (DISENO 8.3, mínimo de datos).
- **Saldo de referencia:** se guarda el de antes y el que puso la importación; al deshacer vuelve al de antes **solo si nadie lo ha cambiado después**.
- **Transferencias internas:** las parejas no se guardan (DISENO 9.3), así que la otra pata se busca como al emparejar. Si es ambiguo, se deja marcada: es mejor una interna de más que esconder una de verdad.
- **No** se deshacen las importaciones del historial de inversiones: podrían dejar ventas sin sus compras. Esas operaciones se borran una a una (se comprueba que no se vende más de lo que hay).

### Exportar (5.3)
- **Excel con openpyxl**, que ya se usaba para leer extractos: sin dependencias nuevas. Mismos filtros que la lista, sin límite de filas, y una hoja «Resumen» con los totales **sin internas** (como los paneles).
- **Importes como número** con formato de euros, para poder sumar en Excel; fechas como fecha de Excel.
- **PDF con el navegador** («Imprimir / PDF» → «Guardar como PDF») en lugar de generarlo en el servidor: sin librerías nuevas y sale igual que la pantalla.

### Tema oscuro (5.4)
- Todos los colores de los componentes pasan a ser **variables CSS** con nombre (`--good`, `--warn`, `--info`, `--field`…). Quedan fijos a propósito la barra lateral (oscura en los dos temas), los colores de las series de los gráficos y los avatares.
- **«Automático» por defecto** (sigue al sistema). La elección se guarda en el **navegador** (`localStorage`), no en la BD: es una preferencia del equipo y no tiene que viajar en los backups.
- **Al imprimir, siempre claro**, para no gastar tinta ni sacar un PDF negro.

### Solo largo plazo (5.5)
- Se filtra en `build()`, la raíz de la cartera: así **todo** (FIFO, TIR, aportaciones, comisiones, comparativa) sale de las mismas operaciones. Las listas de Operaciones y Productos no se filtran: son el registro para apuntar y editar.

### Sugerencias de categoría (5.6)
- **Naive Bayes multinomial** en Python puro (`app/categories/suggest.py`) en lugar de Ollama: sin dependencias, sin RAM extra, igual en el Mac y en el PC, y explicable. Su límite: con un comercio que no ha visto nunca no adivina (no sale nada y se elige a mano, como antes).
- **Se entrena en cada petición** con los movimientos categorizados del usuario (a mano o por regla, sin internas; los 5.000 más recientes). Tarda milisegundos y no guarda nada: siempre al día, no hay migración y no viaja en los backups.
- **Palabras:** el concepto normalizado (mayúsculas y sin acentos), sin números, sin palabras de una letra y sin las que no dicen nada del gasto (COMPRA, TARJ, BIZUM, ENVIAT, TRANSFERENCIA, artículos…). Se añade una «palabra» con el signo del importe, para no confundir un Bizum enviado con uno recibido.
- **Solo sugiere si sabe algo:** al menos 5 movimientos categorizados, alguna palabra conocida (si solo conoce el signo, la «sugerencia» sería la categoría más usada) y confianza ≥ 50 %.
- **No sustituye a las reglas:** aceptar la sugerencia es lo mismo que elegir la categoría (queda `manual`) y sigue saliendo «¿Aplicar siempre?».

### Previsión del gasto (5.7)
- **Recurrentes + media móvil de 3 meses** del resto. Los pagos de los recurrentes se quitan de la media (si no, contarían dos veces), y un anual solo cuenta el mes en que toca.
- **Solo cuentan los meses con movimientos:** un mes sin nada es un mes sin importar, no un mes sin gasto.
- **Para el mes siguiente al elegido** en el selector de mes. Si ese mes está a medias, la media sale baja: la tarjeta dice en qué meses se basa.
- Los Bizum sin categoría entran en «Sin categoría»: son gasto de verdad.

### Ganancias realizadas por año (5.8)
- **FIFO por producto, sumando todas las cuentas** (como la renta con valores homogéneos); es el mismo `calc.fifo` de la pestaña. Cada venta cuenta el año en que se vende.
- **Solo operaciones, sin precios:** no hace falta recorrer la cartera día a día como en `build()`.
- **Informativo:** no aplica la regla de los dos meses (pérdidas con recompra) ni otras reglas fiscales, y la pantalla lo dice. Caudal no da consejos fiscales ni de inversión.

---

## 3. Archivos nuevos y cambiados

| Archivo | Qué |
|---|---|
| `backend/alembic/versions/0009_transaction_notes_tags.py` | `transactions.note`, `transactions.tags` + índice GIN |
| `backend/alembic/versions/0010_imports.py` | Tabla `imports` y `transactions.import_id` |
| `backend/app/models/import_batch.py` | Modelo `Import` |
| `backend/app/importers/undo.py` | Deshacer una importación |
| `backend/app/exports/__init__.py` | Excel de movimientos (hojas «Movimientos» y «Resumen») |
| `backend/app/api/transactions.py` | Nota, etiquetas, `/tags`, filtros comunes y `/export` |
| `backend/app/api/imports.py` | `GET /api/imports`, `DELETE /api/imports/{id}` e `import_id` |
| `backend/app/importers/service.py` | Registra cada importación |
| `backend/app/investments/portfolio.py` · `backend/app/api/portfolio.py` | `long_term_only` / `?long_term=true` |
| `backend/tests/test_transaction_notes_tags.py` · `test_import_undo.py` · `test_transactions_export.py` · `test_long_term_filter.py` | Tests nuevos |
| `frontend/src/theme.ts` · `components/AppearanceCard.tsx` · `components/ImportHistoryCard.tsx` | Tema, Apariencia e historial de importaciones |
| `frontend/src/styles.css` | Variables, tema oscuro, etiquetas e impresión |
| `frontend/src/components/TransactionDialog.tsx` · `pages/MovementsPage.tsx` · `pages/InvestmentsPage.tsx` · `AppShell.tsx` | Pantallas |
| `backend/app/categories/suggest.py` · `backend/app/api/transactions.py` | 5.6: clasificador y `GET /api/transactions/suggestions` |
| `backend/app/forecast/` · `backend/app/api/forecast.py` | 5.7: previsión y `GET /api/forecast` |
| `backend/app/investments/realized.py` · `backend/app/api/portfolio.py` | 5.8: ganancias por año y `GET /api/investments/realized` |
| `backend/tests/test_category_suggestions.py` · `test_forecast.py` · `test_realized.py` | Tests de la 5.6 a 5.8 |
| `frontend/src/pages/ReviewPage.tsx` · `components/ForecastCard.tsx` · `components/RealizedCard.tsx` | Pantallas de la 5.6 a 5.8 |

---

## 4. Cómo se probó

- Todo en Docker, en un entorno **aislado** (red, BD e imágenes `caudal-claude-*`), sin tocar las instancias real y de desarrollo.
- Pantallas: la app con los ejemplos inventados de `samples/` y una cartera inventada, y capturas con **Playwright** (Chromium sin ventana) en claro, en oscuro y con `emulate_media(media="print")`. Sin errores en la consola.
- 5.6 a 5.8: instancia aislada (`COMPOSE_PROJECT_NAME=caudal-claude`, puerto 8093, carpetas de backup en un directorio temporal) con cuatro meses de movimientos y una cartera inventados, y capturas con la imagen de Docker `mcr.microsoft.com/playwright/python:v1.49.0-jammy` (claro, oscuro y móvil de 390 px, sin desplazamiento a lo ancho). Las cifras se comprobaron a mano: por ejemplo, la venta de 2026 (FIFO: 2 × 100 € + 2 × 120 € = 440 € de coste, vendida por 420 €) da −20 €.

---

## 5. Problemas encontrados y cómo se resolvieron

| Problema | Causa | Solución |
|---|---|---|
| Dos tests de sincronización fallarían con cada migración nueva | Tenían escrito `"0008"` como última migración | Comparan con `head_revision()` / la mayor de las conocidas |
| Un texto que empieza por «=» saldría como fórmula en el Excel | openpyxl toma por fórmula cualquier `str` que empiece por `=` | Cada texto se marca como texto (`cell.data_type = "s"`), con test |
| En oscuro, la barra lateral se habría vuelto clara | `.side` usaba `--ink`, que en oscuro es el color claro del texto | Variable propia, `--side` |
| `ruff check` fallaba al empezar la 5.6 | Una línea de 114 caracteres en `app/auth/reset.py` (de la 4.1) | Partida en dos líneas |
| Las ganancias o pérdidas a cero salían como `"0"` y no `"0.00"` | `Decimal(0)` sin redondear al céntimo | `cents()` al final, como el resto de cifras |
| El PDF saldría negro con el tema oscuro | La impresión usa los colores de la pantalla | `beforeprint` / `afterprint` fuerzan el tema claro |
| Los gráficos saldrían vacíos en el PDF | Los navegadores no imprimen fondos de CSS | `print-color-adjust: exact` |

---

## 6. Criterios de "hecho"

| Criterio (CLAUDE.md §7, Fase 5: «lo elegido funciona, con tests») | Estado |
|---|---|
| Notas y etiquetas: alta, edición, filtro, búsqueda, aislamiento | ✅ 10 tests |
| Deshacer importación: borra, saldo, transferencias, ambigüedad, aislamiento | ✅ 9 tests |
| Exportar: columnas, filtros, totales, sin fórmulas, aislamiento | ✅ 7 tests; PDF revisado en Chromium |
| Tema oscuro: legible en todas las pestañas, impresión en claro | ✅ revisado con capturas |
| Solo largo plazo: cálculos, API, comparativa, aislamiento | ✅ 4 tests y captura |
| Sugerencias: aprende, no sugiere sin datos ni con dudas, signo, sin internas, aislamiento | ✅ 10 tests y captura |
| Previsión: recurrentes + media, anuales, meses sin datos, internas e ingresos fuera, aislamiento | ✅ 8 tests y captura |
| Ganancias por año: FIFO entre años, ganancias y pérdidas aparte, dividendos y comisiones, largo plazo, aislamiento | ✅ 7 tests y captura |
| Multidivisa en Wise | ⏸ aplazada (falta un extracto de ejemplo) |
| Probarlo Gerard en su instancia de desarrollo | ⏳ |

---

## 7. Apuntes para aprender

- **Arrays en PostgreSQL + índice GIN.** Una columna puede guardar una lista (`VARCHAR(30)[]`). `tags @> ARRAY['viaje']` («contiene») usa el índice GIN, que indexa cada elemento por separado: es el mismo tipo de índice que se usa para búsqueda de texto y JSON. `unnest(tags)` convierte la lista en filas para contarlas con `GROUP BY`.
- **Inyección de fórmulas (CSV/Excel injection).** Si una celda empieza por `=`, `+`, `-` o `@`, Excel puede ejecutarla como fórmula (por ejemplo, un `HYPERLINK` a una web). En `.xlsx` basta con guardar la celda como texto; en un CSV haría falta anteponer una comilla.
- **Variables CSS y `prefers-color-scheme`.** `:root { --card: #fff }` y luego `var(--card)`. Para el tema oscuro solo se redefinen las variables: dentro de `@media (prefers-color-scheme: dark)` (automático) o con `:root[data-theme='dark']` (elegido). `color-scheme: dark` hace que el navegador pinte en oscuro también los controles nativos (selects, barras de desplazamiento).
- **`@media print`.** Estilos que solo se aplican al imprimir: ocultar la navegación, evitar que una tarjeta se parta entre páginas (`break-inside: avoid`) y forzar los fondos (`print-color-adjust: exact`).
- **Naive Bayes multinomial.** Para cada categoría *c*: P(c | palabras) ∝ P(c) · Π P(palabra | c). P(c) es la proporción de movimientos de esa categoría; P(palabra | c), cuántas veces sale la palabra en *c* entre el total de palabras de *c*. «Naive» porque supone que las palabras son independientes (no lo son, pero funciona muy bien con textos cortos).
- **Suavizado de Laplace.** Si una palabra nunca salió en *c*, P(palabra | c) = 0 y anularía todo el producto. Se suma 1 a cada cuenta: (n + 1) / (total + tamaño del vocabulario).
- **Logaritmos y softmax estable.** Multiplicar muchas probabilidades pequeñas da números que el ordenador redondea a 0, así que se suman logaritmos. Para volver a probabilidades se hace un softmax restando antes el máximo (exp(s − máx)): el resultado es el mismo y no se desborda.
- **Media móvil.** La media de las últimas *n* observaciones, que «se mueve» al llegar una nueva. Suaviza los meses raros; con *n* = 3 reacciona rápido a un cambio de hábitos.
- **FIFO fiscal.** En España, al vender participaciones de un mismo valor se consideran vendidas las más antiguas, aunque estén en brokers distintos. Por eso las ganancias por año juntan todas las cuentas de cada producto.
- **Dependencias de FastAPI como filtros.** `filters: Annotated[Filters, Depends(transaction_filters)]` lee los parámetros de la URL una sola vez y los comparten la lista y la exportación.

---

## 8. Chuleta de comandos y glosario

| Para qué | Comando |
|---|---|
| Ver las etiquetas de la base (desarrollo) | `docker compose exec db psql -U caudal -d caudal -P pager=off -c "SELECT unnest(tags), count(*) FROM transactions GROUP BY 1"` |
| Ver las importaciones registradas | `docker compose exec db psql -U caudal -d caudal -P pager=off -c "SELECT id, account_id, first_date, last_date, new_count FROM imports ORDER BY id DESC"` |
| Ver los datos de la 5.6 a 5.8 sin pantalla | Con la sesión iniciada en el navegador, abrir `http://localhost:8080/api/transactions/suggestions`, `/api/forecast` o `/api/investments/realized` |

**Glosario:** *Naive Bayes* (clasificador probabilístico que supone las palabras independientes) · *suavizado de Laplace* (sumar 1 a cada cuenta para que nada tenga probabilidad 0) · *softmax* (convierte puntuaciones en probabilidades que suman 1) · *media móvil* (media de los últimos *n* valores) · *GIN* (Generalized Inverted Index, índice para listas, JSON y texto) · *`localStorage`* (almacén del navegador por web, que no sale del equipo) · *Playwright* (herramienta para manejar un navegador desde código y sacar capturas).
