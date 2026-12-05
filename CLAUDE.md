# CLAUDE.md: cómo trabajar en Caudal, de la Fase 0 al final

> Este archivo es para **Claude**. Explica cómo arrancar, ejecutar y cerrar **cada fase** del proyecto hasta terminarlo entero.
> Léelo **al principio de cada conversación**, junto con `docs/DISENO.md`.

---

## 1. Documentos y prioridad

| Documento | Qué es | Prioridad |
|---|---|---|
| Lo que diga Gerard en la conversación | Instrucción actual | 1 (manda sobre todo; si contradice un documento, avisa y propón actualizarlo) |
| `docs/DISENO.md` | **Fuente de verdad**: decisiones, formatos de bancos, modelo de datos, lógica, backups, seguridad, roadmap | 2 |
| `CLAUDE.md` (este archivo) | Cómo trabajar y el detalle de cada fase | 3 |
| `maqueta/caudal-maqueta.html` | Diseño visual de referencia (datos inventados) | 4 |
| `README.md` | Presentación del proyecto (se actualiza al cerrar cada fase) | — |
| `CHANGELOG.md` | Qué se ha hecho en cada fase. **Sirve para saber en qué punto está el proyecto.** | — |

## 2. Con quién trabajas

- **Gerard**, estudiante de 4º de Ingeniería Informática. Sabe programar; no hace falta explicar lo básico, pero sí **por qué** se elige cada cosa cuando no es obvio.
- Desarrolla sobre todo en un **MacBook Air M5** (macOS, Apple Silicon, zsh). También tiene un portátil y el PC de casa con **Windows** (PowerShell); en los dos se desarrolla, cada uno con su instancia de datos inventados. **Desde el 2026-12-02 (Fase R, R.7), la instancia real, con los datos de verdad, está en un servidor en casa**: una torre vieja con **Debian 13**, a la que se entra por **Tailscale** (`http://caudal:8080`, también desde el móvil fuera de casa) y se administra por SSH (`ssh gerard@caudal`). Todo tiene que funcionar en los tres sistemas.
- Prefiere **archivos completos y comandos exactos para copiar y pegar**, paso a paso, en **español**.
- Valora la **honestidad**: si algo es mala idea o tiene riesgos, díselo y propón una alternativa.
- Los usuarios finales son **Gerard** y **sus padres** (que no son técnicos).

## 3. Lenguajes, versiones y convenciones

### Lenguajes
| Parte | Lenguaje | Stack |
|---|---|---|
| Backend | **Python 3.12** | FastAPI, SQLAlchemy 2 (estilo `Mapped[...]`), Alembic, Pydantic v2, openpyxl, python-multipart, argon2-cffi, httpx, cryptography, pytest, ruff (sin APScheduler: los backups y los precios periódicos usan hilos de la app) |
| Frontend | **TypeScript** (`strict`) | React + Vite, React Router, ESLint + Prettier. Gráficos en CSS como la maqueta (sin Recharts: no hizo falta en la Fase 3) |
| Base de datos | **SQL** | PostgreSQL 16 |
| Infraestructura | YAML, Batch, PowerShell, Bash | Docker Compose, scripts `.bat` que llaman a un `.ps1` (Windows), `.command` (Mac) y `.sh` para la torre (`scripts/linux/`, Debian); en la torre, systemd (`/etc/fstab`, temporizador de rclone) y Tailscale |

- Usa las **versiones estables actuales** al empezar la Fase 1a y **fíjalas** (`pyproject.toml` + lock, `package.json` + `package-lock.json`, imágenes Docker con etiqueta concreta: `python:3.12-slim`, `postgres:16`, `node:<LTS>`). No uses versiones beta.
- Si dudas de que una API de una librería exista en la versión fijada, dilo y propón cómo comprobarlo. **No inventes funciones.**

### Idioma del código
- **Identificadores del código, tablas y columnas: en inglés.** Textos de la interfaz, mensajes de error al usuario y documentación: en **castellano**. Los comentarios pueden ir en castellano.
- **Equivalencia con `docs/DISENO.md`:**

| DISENO.md | Código / BD |
|---|---|
| usuarios | `users` |
| cuentas (tipo gasto / inversion / mixta) | `accounts` (`kind`: `spending` / `investment` / `mixed`) |
| categorias | `categories` |
| movimientos | `transactions` (concepto → `description`) |
| estado_categoria (auto / manual / revisar) | `category_status` (`auto` / `manual` / `review`) |
| es_transferencia_interna | `is_internal_transfer` |
| huella | `fingerprint` |
| reglas | `rules` |
| formatos_importacion | `import_formats` |
| productos | `products` |
| operaciones_inversion | `investment_operations` |
| precios | `prices` |
| valores_manuales | `manual_valuations` |
| tipos_cambio | `exchange_rates` |
| productos.tipo (etf / accion / fondo / cripto / pension / materia_prima / otro) | `products.kind` (`etf` / `stock` / `fund` / `crypto` / `pension` / `commodity` / `other`) |
| operaciones_inversion.tipo (compra / venta / dividendo / comision) | `investment_operations.kind` (`buy` / `sell` / `dividend` / `fee`) |
| fuente_precio · id_fuente · largo_plazo | `price_source` · `source_id` · `long_term` |
| objetivos | `goals` |
| registro_backups | `backup_log` (destino → `destination`: `usb` / `cloud`; etiqueta visible «Google Drive») |
| sesiones | `sessions` (`token_hash`, `last_seen_at`) |
| importaciones (para deshacerlas, Fase 5) | `imports` (`transactions.import_id`) |
| nota · etiquetas de un movimiento (Fase 5) | `transactions.note` · `transactions.tags` |
| subtipo_liquidez (efectivo / fondo_monetario) | `accounts.liquidity_type` (`cash` / `money_market`) |

### Reglas técnicas
- **Dinero:** `Decimal` en Python y `NUMERIC(12,2)` en la BD; participaciones con `NUMERIC(18,8)`; precios con `NUMERIC(18,6)`. **Nunca `float`** para importes. En el frontend, el dinero viaja como **string** en el JSON y se formatea con `Intl.NumberFormat('es-ES', {style:'currency', currency:'EUR'})`. Ojo: `es-ES` no agrupa los miles en números de 4 cifras; usa `useGrouping: 'always'` o un formateador propio para que salga `1.234 €`.
- **Fechas:** tipo `DATE` para movimientos y `TIMESTAMPTZ` para eventos; zona horaria `Europe/Madrid`.
- **API:** todo bajo `/api/...`, JSON, errores con `{"detail": "mensaje en castellano"}`, autenticación con cookie de sesión. **Cada endpoint filtra por el usuario de la sesión.**
- **Migraciones:** todo cambio de esquema va con una migración de Alembic. Nunca `create_all` en producción.
- **Configuración:** solo por `.env`. Nada escrito a fuego (rutas, contraseñas, puertos).
- **Calidad:** `ruff check` + `ruff format`, `pytest`, `npm run lint`, `npm run build` sin errores antes de dar una fase por buena. Todo se ejecuta en Docker: `docker compose run --rm tests`, `docker compose run --rm tests ruff check .`, `docker compose run --rm tests ruff format --check .` y `docker compose run --rm web`.
- **Commits:** en **inglés**, en minúsculas e imperativo, sin prefijo de tipo y **con la fase al final**, como en las fases 1 y 2: `add price refresh thread and prices api (phase 3, step 3.2c)`. El cierre de una fase va como `docs: close phase 3`. Se hace commit y push **al final de cada parte** de la fase, directamente en `main`. Si Gerard cambia de equipo a mitad de una parte: commit `wip: … (phase 3, step 3.2c)` y push.

## 4. Protocolo de cada conversación

### Al empezar
1. **Lee** `docs/DISENO.md` y este archivo.
2. **Averigua el estado.** Pide a Gerard, en una sola petición:
   - qué dice `CHANGELOG.md` (o qué fase cerró la última vez);
   - la salida de `git log --oneline -10` y `git status`;
   - si la fase toca código ya existente, los archivos concretos que vas a modificar (no todo el proyecto).
3. **Comprueba los prerrequisitos** de la fase (sección 7). Si falta algo, pídelo antes de escribir código.
4. **Presenta el plan** en 3 a 6 líneas: qué vas a hacer, en qué orden, qué archivos se crean o cambian y qué necesitas de él. Si la fase es grande, divídela en **pasos** que se puedan probar por separado.

### Durante
5. Entrega **paso a paso**. Cada paso, con:
   - los **archivos completos** con su ruta;
   - los **comandos exactos** en zsh (Mac) y, si cambian, en PowerShell (Windows);
   - **cómo comprobar** que funciona (qué debería ver o qué test debería pasar).
6. Espera la confirmación ("funciona" o el error) antes del siguiente paso, salvo que Gerard pida todo de golpe.
7. Ante un error: pide la salida exacta (`docker compose ps`, `docker compose logs app --tail 100`, la traza de `pytest`, la consola del navegador), encuentra la **causa raíz**, explícala en 1-2 frases y corrige.

### Al terminar la fase
8. Repasa los **criterios de "hecho"** de la fase uno a uno, con Gerard. Los que necesitan **datos reales o probar a fondo el uso** no se hacen al cerrar cada fase: se apuntan como *aplazados* en `docs/fases/FASE_<n>.md` y en el pendiente 11 de DISENO, y se revisan todos juntos al final (decisión de Gerard, Fase 1c). Los tests, el lint y el build sí se pasan en cada fase.
9. Entrega las actualizaciones de documentación:
   - **`CHANGELOG.md`:** una entrada nueva para la fase (sección 9).
   - **`README.md`:** estado del roadmap (⬜ → ✅) y lo que cambie en instalación o uso.
   - **`docs/DISENO.md`:** solo si cambió alguna decisión, con el texto exacto que hay que sustituir.
   - **`docs/fases/FASE_<n>.md`** (por ejemplo, `FASE_1a.md`): qué se ha hecho y cómo (comandos y archivos), decisiones, problemas encontrados y su solución, **apuntes para aprender** los conceptos nuevos, chuleta de comandos y glosario. Mismo formato que `docs/fases/FASE_0.md`.
10. Propón el **mensaje de commit** y el comando (`git add -A` + `git commit -m "…"`).
11. Termina con el **mensaje para empezar la siguiente fase** en un chat nuevo (copia el de la sección 7).

## 5. Formato de entrega

- **Fases en partes pequeñas** (1.1, 1.2…), cada una con sus comprobaciones y su commit. El estado de la fase se lleva en `docs/fases/FASE_<n>.md`.
- **Archivos como bloques para pegar en la terminal:** `cat > ruta <<'EOF' … EOF`, con la **ruta completa desde la raíz** (por ejemplo `backend/app/importers/imagin.py`). Funcionan en zsh (Mac) y en **Git Bash** (Windows); en PowerShell no. Recordar que se pegan en la terminal, no en un archivo abierto, y una sola vez. Después de cada bloque, `wc -l` para comprobar que ningún archivo quedó vacío.
- Antes de entregar, **probarlo**: ruff, pytest, lint y build y, si hay pantallas, en un navegador.
- **Archivo nuevo o cambio grande:** entero. **Cambio pequeño en un archivo largo:** indica exactamente qué bloque sustituir, con el texto anterior y el nuevo.
- **Comandos:** siempre desde la raíz del proyecto (`caudal/`), en zsh (Mac); si en Windows son distintos, añade debajo los de Git Bash o PowerShell. Diferencias habituales: `sed -i ''` (Mac) / `sed -i` (Git Bash); `curl.exe` en PowerShell; `psql` siempre con `-P pager=off`.
- **Sin TODOs**, sin `pass` de relleno y sin "implementa aquí". Si algo queda fuera a propósito, dilo y en qué fase se hará.
- No repitas archivos que no cambian.

## 6. Contrato de la API (previsto)

| Fase | Método y ruta | Uso |
|---|---|---|
| 1a | `GET /api/setup/status` · `POST /api/setup` | Saber si hay usuarios y crear los iniciales |
| 1a | `GET /api/auth/users` | Tarjetas de "¿Quién entra?" (solo nombre visible, inicial y color) |
| 1a | `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me` | Sesión |
| 1a | `GET/POST/PATCH /api/accounts` · `GET /api/accounts/{id}` | Cuentas del usuario (404 si es de otro) |
| 1b | `POST /api/imports` (multipart: `account_id` + archivo, máx. 5 MB) | Importar extracto → `{read, new, duplicates, review, internal, errors, warnings, closing_balance, closing_date}` (`errors`: lista de `{row, field, value, message}`) |
| 1b | `POST /api/transactions` | Alta manual de un movimiento (filas que no se han podido leer); busca pareja de transferencia |
| 1c | `GET /api/transactions?month=&q=&category=&status=&account=&limit=&offset=` → `{items, total}` · `PATCH /{id}` · `DELETE /{id}` | Movimientos (`status`: `review` / `auto` / `manual` / `internal`; `limit=0` = solo el total) |
| 1c | `GET/POST/PATCH/DELETE /api/categories` | Categorías (con cuántos movimientos y reglas tiene cada una) |
| 1c | `GET/POST/PATCH/DELETE /api/rules` · `POST /api/rules/apply?include_auto=` | Reglas. `POST` crea o sustituye la regla con el mismo texto (lo usa «¿Aplicar siempre?») |
| 1c | `GET /api/dashboard/net-worth?month=` · `GET /api/dashboard/cashflow?month=&account_id=` | Datos de Patrimonio y Movimientos (sin `month`: el del último movimiento). Con `account_id` (R.6k), Movimientos de una sola cuenta; 404 si es de otro |
| 1d | `GET /api/backups/status` · `POST /api/backups/run` | Indicador y backup manual (los backups son de la BD entera: cualquier usuario con sesión ve el mismo estado; 409 si falta la contraseña o hay otro en marcha) |
| 2 | `GET/PUT /api/budgets?month=` · `GET /api/alerts?month=` · `GET /api/recurring?month=&account_id=` (R.6l: de una cuenta) · `GET/PUT/DELETE /api/goals` | Control del gasto (sin `month`: el del último movimiento). `PUT /api/budgets` recibe `{items: [{category_id, amount}]}` y `amount: null` quita el presupuesto; `PUT /api/goals` recibe `{name, target_amount}` |
| 3 | `GET /api/products/search?q=` · `GET /api/products/preview?symbol=` · `GET/POST /api/products` · `GET/PATCH/DELETE /api/products/{id}` | Productos: buscador, vista previa del precio y alta (comprueba que hay precio; 502 si Yahoo no responde). El símbolo no se cambia; un producto con operaciones no se borra (409) |
| 3 | `GET/POST /api/investments/operations` · `GET/PATCH/DELETE /api/investments/operations/{id}` · `POST /api/investments/import` | Operaciones (compra, venta, dividendo, comisión) en cuentas de inversión del usuario. Nunca se vende más de lo que hay **en esa cuenta**: se comprueba al crear, editar y borrar (422). `GET /api/investments/template?format=xlsx|csv` da la plantilla vacía; `POST /api/investments/import` (account_id, file, confirm) hace la vista previa o guarda **todo o nada** (mirar `saved`); acepta la plantilla de Caudal o el CSV de transacciones de Scalable (R.6c) o de Trade Republic (R.6d) |
| 3 | `GET /api/investments/summary` · `GET /api/investments/positions` · `GET /api/investments/benchmark` | Pestaña Inversiones |
| R | `GET /api/investments/positions?account_id=` | Posiciones de una sola cuenta (R.6h): su FIFO, su coste y su peso; 404 si es de otro |
| R | `GET /api/investments/chart?range=day\|week\|month\|year\|all&account_id=&long_term=` | Gráfico de Inversiones (R.6g): ganancia acumulada día a día en el periodo, sin contar lo aportado → `{range, account_id, start, end, gain, gain_pct, points: [{date, time, gain, value}], intraday, missing}`. «Día» (cada 10 min) y «Semana» (cada hora) usan la cotización de Yahoo dentro del día (`intraday: true`, con `time`); si Yahoo no responde, un punto por día. Sin `account_id`, todas; una cuenta de otro, 404; una de gasto, 422 |
| 3 | `GET /api/prices/status` · `POST /api/prices/refresh` | Último precio de cada producto del usuario (y si está desactualizado) y actualización manual de **sus** productos; 409 si ya hay una actualización en marcha |
| R | `GET/PUT /api/layout` | Ajustes → Pantallas (R.6m): qué tarjetas ve el usuario en cada pestaña y en qué orden → `{layout: {patrimonio\|movimientos\|inversiones: [{id, visible}]} \| null}` (null = orden de fábrica, `frontend/src/layout.ts`). Cada usuario, lo suyo |
| R | `GET /api/accounts/{id}/interest` · `POST …/interest/rates` · `DELETE …/interest/rates/{id}` · `POST …/interest/adjustments` · `DELETE …/interest/adjustments/{id}` | Intereses estimados (R.6o): interés anual por periodos (`{start_date, rate}` en %, la misma fecha sustituye) y ajustes al saldo real (`{date?, real_balance}`, sin fecha = hoy, nunca futura) → `{rates, adjustments, today, balance, interest, total}`. El net-worth da `interest` por cuenta. 404 si la cuenta es de otro |
| R | `GET/POST /api/recurring/manual` · `PATCH/DELETE /api/recurring/manual/{id}` | Pagos recurrentes a mano (R.6o): `{name, amount, frequency: monthly\|annual, start_date, account_id?, category_id?}`; la cuenta y la categoría, del usuario (404 si no). `GET /api/recurring` los suma con `manual_id` y `account_id`, y da `hidden_count`. Un detectado se oculta con `POST /api/recurring/hidden {key}` (o al crear uno a mano con `replaces: key`); `DELETE /api/recurring/hidden` los vuelve a enseñar todos. El cashflow da también `year_savings` (balance desde enero) |
| R | `POST /api/auth/password` · `GET /api/auth/sessions` · `DELETE /api/auth/sessions/{id}` · `DELETE /api/auth/sessions` | Menú del perfil (R.6o): cambiar la contraseña propia `{current_password, new_password}` (400 si la actual no es; cuenta para el bloqueo; cierra las demás sesiones) y sesiones abiertas `[{id, created_at, last_seen_at, user_agent, current}]`; cerrar una (409 si es la de ahora, 404 si es de otro) o todas menos esta → `{closed}` |
| R | `GET /api/dashboard/net-worth?month=&account_id=` | Patrimonio de una sola cuenta (R.6o): su liquidez, lo invertido en ella (plusvalía con su FIFO), su reparto por tipo y su evolución; 404 si es de otro |
| R | `GET /api/sync/status` | «Última copia» en «¿Quién entra?»: sin sesión, solo el equipo, la versión y quién guardó la última copia y cuándo (no expone datos de nadie) |
| 5 | `GET /api/transactions?tag=` · `GET /api/transactions/tags` | Notas y etiquetas: `note` y `tags` en el alta, la edición y la lista; `q` busca también en la nota; `/tags` da las etiquetas del usuario con su número de movimientos |
| 5 | `GET /api/transactions/export?month=&q=&category=&tag=&status=&account=` | Excel con los movimientos de la lista (mismos filtros, sin límite): hojas «Movimientos» y «Resumen» (totales sin internas). Los textos nunca se guardan como fórmula |
| 5 | `GET /api/imports?account_id=&limit=` · `DELETE /api/imports/{id}` | Últimas importaciones de extractos y deshacer una entera → `{deleted, unpaired, balance_restored}`. `POST /api/imports` devuelve también `import_id` |
| 5 | `GET /api/transactions/suggestions?limit=` | Categoría sugerida para los movimientos por revisar → `[{transaction_id, category_id, confidence}]` (Naive Bayes con lo que el usuario ya categorizó; `confidence` en %, solo si es ≥ 50) |
| 5 | `GET /api/forecast?month=` | Previsión del gasto del mes **siguiente** al elegido: recurrentes que tocan ese mes + media del resto de los últimos 3 meses con movimientos, por categoría (sin `month`: el del último movimiento) |
| 5 | `GET /api/investments/realized?long_term=` | Ganancias realizadas por año (FIFO por producto, sumando cuentas): `[{year, gains, losses, net, dividends, fees, sales: [...]}]`. Informativo |
| 4 | `GET/POST/PATCH /api/admin/users` · `POST /api/admin/users/{id}/reset-password` · `GET/POST /api/import-formats` | Administración y asistente genérico |

Si durante una fase conviene cambiar el contrato, se cambia y se actualiza esta tabla.

## 7. Las fases, de principio a fin

Orden obligatorio: **0 → 1a → 1b → 1c → 1d → 2 → 3 → R → 4 → 5 → 6 → 7**. La Fase R (puesta en marcha) se añadió el 2026-11-05: Gerard empieza a usar lo suyo, en el Mac y en el PC, antes de la parte de los padres. La Fase 6 (Mac) puede hacerse en cualquier momento después de la 1d; el Mac ya está preparado para desarrollar desde el 2026-10-11 (sección 16.1 de DISENO). La 7 es opcional. **Excepción (2026-11-26):** los extras de la Fase 5 que eligió Gerard y no dependen de los padres (notas, etiquetas, deshacer importación, exportar, tema oscuro y «solo largo plazo») se adelantan y se hacen mientras él completa la R.4 y la R.5 con sus datos. **Cambio (2026-11-30):** la Fase 4 queda en pausa (hecha la 4.1) hasta que lo de Gerard funcione con datos reales; mientras, se terminó el resto de la Fase 5 (sugerencias con Naive Bayes en lugar de Ollama, previsión y ganancias por año; la multidivisa, aplazada). La Fase 7 va cuando todo funcione. **Cambio (2026-12-01):** dentro de la Fase R se añade la **R.7, servidor en casa**: la instancia real pasa a una torre con Debian y se entra por Tailscale desde el PC, el Mac y el móvil. Se deja de usar la sincronización entre el Mac y el PC.

---

### Fase 0: preparar el entorno
- **Objetivo:** dejar el PC listo, sin escribir código de la app.
- **Prerrequisitos:** ninguno.
- **Necesito de Gerard:** nada al empezar; durante la fase, capturas o salidas de comandos si algo falla.
- **Pasos:**
  1. Comprobar que la **virtualización** está activada (Administrador de tareas → Rendimiento → CPU → "Virtualización: habilitada"; si no, activarla en la BIOS). Instalar **WSL2** (`wsl --install`) y **Docker Desktop**, y desactivar *"Start Docker Desktop when you sign in"*. Limitar la memoria de WSL con `%UserProfile%\.wslconfig` (`[wsl2]` + `memory=4GB`), para que Docker no le quite RAM al resto del PC. Comprobar con `docker run hello-world`.
  2. Instalar Git y VS Code (extensiones: Python, Pylance, Ruff, ESLint, Prettier, Docker). Configurar `git config --global user.name/user.email`.
  3. Crear la carpeta `caudal/` con README, CLAUDE.md, CHANGELOG.md, INSTRUCCIONES, `docs/` y `maqueta/`. `git init`, primer commit. Repositorio **privado** en GitHub (opcional).
  4. Pendrive: se mantiene su nombre de volumen `Gerard` (exFAT) y se crea la carpeta `CaudalBackups/`.
  5. Carpeta `CaudalBackups/` en OneDrive y su **ruta exacta** (`Get-ChildItem $env:USERPROFILE -Filter "OneDrive*"`).
  6. `samples/imagin_ejemplo.xlsx` y `samples/wise_ejemplo.xlsx` con **datos inventados**, sin romper el formato. Comprobar si la `Fecha` de imagin es fecha de Excel o texto.
  7. (Opcional, no bloquea) Mirar qué exportan Trade Republic y Scalable. **Resuelto:** se llevan a mano (sección 6.3 de DISENO).
- **Hecho cuando:** `docker run hello-world` funciona; el repositorio tiene el primer commit; existen los dos ejemplos; se conoce la ruta de OneDrive.
- **Mensaje para empezar:** `Empezamos la Fase 0 de Caudal. Sigue CLAUDE.md.`

---

### Fase 1a: base del proyecto + inicio de sesión
- **Objetivo:** el esqueleto completo funcionando en Docker, con login y dos usuarios aislados.
- **Prerrequisitos:** Fase 0.
- **Necesito de Gerard:** la ruta de OneDrive del equipo en el que trabaje (para el `.env`; las dos están en la sección 10 de DISENO), aunque los backups no se implementen hasta la 1d.
- **Entregables:**
  - `docker-compose.yml` (`app` + `db`, volumen `pgdata`, puerto `APP_PORT`, healthcheck de la BD), `.env.example`, `.gitignore` (sección 13 de DISENO), `.dockerignore`.
  - `.gitattributes` con los finales de línea correctos: `*.bat` y `*.cmd` → `eol=crlf`; `*.sh`, `*.command` y `*.py` → `eol=lf`. Así los scripts funcionan en Windows y en Mac.
  - Rutas con espacios (por ejemplo, `OneDrive - udl.cat`) **siempre entre comillas** en `.env`, `docker-compose.yml` y los scripts.
  - `backend/`: `Dockerfile` multietapa (construye el frontend con Node y lo sirve FastAPI como estáticos), `pyproject.toml`, `app/main.py`, `app/config.py` (pydantic-settings), `app/db.py`, modelos `users`, `accounts`, `categories`, `transactions`, `rules`, `backup_log`, migración inicial de Alembic, `app/auth/` (hash Argon2, sesiones en BD con el hash del token, caducidad por inactividad, bloqueo tras 5 intentos), endpoints de setup, auth y accounts.
  - `frontend/`: Vite + React + TS, estilos según la maqueta (variables CSS de la sección 14 de DISENO, fuentes Space Grotesk y Manrope), pantallas **Asistente de primer arranque**, **"¿Quién entra?"**, **Contraseña** y un **panel vacío** con la barra lateral, el usuario y "Cerrar sesión".
  - `backend/tests/`: login correcto e incorrecto, bloqueo, caducidad y **aislamiento** (el usuario A recibe 404 al pedir recursos de B).
- **Hecho cuando:** `docker compose up -d --build` → `http://localhost:8080` muestra el asistente; se crean `gerard` (admin) y `padres`; cada uno entra y ve su panel vacío; los tests pasan; los datos sobreviven a `docker compose down` + `up`.
- **Mensaje para empezar:** `Empezamos la Fase 1a de Caudal (base + inicio de sesión). Sigue CLAUDE.md.`

---

### Fase 1b: importadores imagin + Wise
- **Objetivo:** importar extractos reales sin duplicados ni transferencias infladas.
- **Prerrequisitos:** 1a. Archivos `samples/imagin_ejemplo.xlsx` y `samples/wise_ejemplo.xlsx`.
- **Necesito de Gerard:** **los dos archivos de ejemplo adjuntos** (inventados). **No escribas el importador sin verlos.**
- **Entregables:**
  - `backend/app/importers/base.py` (interfaz común: `detect(workbook) -> bool`, `parse(workbook) -> ParseResult`, con los movimientos, las filas con error y los avisos de saldo), `imagin.py`, `wise.py` y un registro de importadores.
  - Normalización: importes `-14,50EUR` → `Decimal('-14.50')`; fechas como texto `dd/mm/aaaa` (aceptar también fecha de Excel); conceptos de imagin en catalán y a veces en minúsculas (`BIZUM ENVIAT`, `enviament de dine`); concepto de Wise (Comercio → beneficiario o pagador → Descripción); columnas ignoradas.
  - `fingerprint` según la sección 9.2 de DISENO; inserción con `ON CONFLICT DO NOTHING` sobre `(account_id, fingerprint)`.
  - `app/transfers/`: emparejar transferencias internas (sección 9.3), dentro del mismo usuario.
  - Comprobación del saldo: el saldo calculado frente al último `Saldo` del extracto (avisar si no cuadra).
  - `POST /api/imports` y pantalla **Importar** (elegir cuenta, arrastrar archivo, resumen "leídos / nuevos / ya existían / por revisar / internos / con error"). Las filas que no se pueden leer se listan con la fila y el dato que ha fallado, y se pueden **añadir a mano** desde esa pantalla.
  - Tests con `samples/`: lectura, signos, duplicados (importar dos veces = 0 nuevos), dos compras iguales el mismo día **no** se toman por duplicado (imagin) y emparejado de transferencias, y que una fila con un importe ilegible aparece en `errors` sin abortar el resto.
- **Hecho cuando:** importar dos veces el mismo archivo da 0 nuevos; el saldo cuadra con el extracto; una recarga imagin → Wise queda marcada como interna; los tests pasan.
- **Mensaje para empezar:** `Empezamos la Fase 1b de Caudal (importadores imagin + Wise). Te adjunto los ejemplos inventados. Sigue CLAUDE.md.`

---

### Fase 1c: categorización + pestañas Movimientos y Patrimonio
- **Objetivo:** la app ya es útil en el día a día.
- **Prerrequisitos:** 1b.
- **Necesito de Gerard:** que confirme o retoque las **categorías iniciales** (sección 9.4 de DISENO).
- **Entregables:**
  - Semilla de categorías y reglas por usuario al crearlo; motor de reglas (mayúsculas, sin acentos, prioridad); `category_status`.
  - Pantalla **Revisar** y el flujo "¿Aplicar siempre a 'X'?" → crea la regla y la reaplica a los pendientes.
  - **Estructura de 3 pestañas** (Patrimonio, Movimientos, Inversiones) con la barra lateral, igual que la maqueta.
  - **Movimientos:** 4 indicadores, ingresos vs gastos a 12 meses, gasto por categoría, tabla con buscador y filtros, alta, edición y borrado manual, botón de importar.
  - **Patrimonio:** indicadores, evolución y entidades **solo con liquidez** (saldo de referencia de cada cuenta + movimientos posteriores). Reparto por tipo con "Efectivo" y "Fondo monetario".
  - **Inversiones:** estado vacío "Todavía no hay inversiones".
  - Tests: reglas, reaplicación y totales del panel (que excluyen las internas).
- **Hecho cuando:** tras importar un mes real, todo lo que no sea Bizum queda categorizado; los totales del panel coinciden con una suma manual; se parece a la maqueta.
- **Mensaje para empezar:** `Empezamos la Fase 1c de Caudal (categorización + pestañas). Sigue CLAUDE.md.`

---

### Fase 1d: backups + accesos directos
- **Objetivo:** no perder nunca datos y abrir o cerrar la app con doble clic.
- **Prerrequisitos:** 1c. El pendrive `Gerard` con `CaudalBackups/` y la carpeta de OneDrive creados.
- **Necesito de Gerard:** la contraseña de backup en su `.env` (**nunca** en el chat).
- **Entregables:**
  - `app/backup/`: `pg_dump -Fc` → AES-256-GCM (clave por scrypt con sal aleatoria guardada en la cabecera del archivo) → `caudal_AAAA-MM-DD_HHMM.dump.enc`; rotación de 30; `backup_log`; los 4 disparadores (tras importar, cada 60 min si hubo cambios, al cerrar y al arrancar si hay más de 7 días).
  - Montaje de los destinos: OneDrive por `ONEDRIVE_DIR`; el pendrive lo **detecta el script de arranque** por su nombre de volumen y monta su ruta (si no está, el panel lo indica).
  - Indicador `Último backup · Pendrive ✓/✗ · OneDrive ✓/✗` y `POST /api/backups/run`.
  - Scripts `scripts/windows/`: `Caudal.bat` (abre Docker Desktop si hace falta y espera, detecta el pendrive, `docker compose up -d`, espera al healthcheck, abre el navegador), `Cerrar Caudal.bat` (backup y `down`), `Restaurar backup.bat`, `Restablecer contraseña.bat`. Cada `.bat` llama a un `.ps1` (UTF-8 con BOM) con la lógica. Equivalentes en `scripts/mac/*.command`.
  - **Hecho (2026-10-30):** detalle en `docs/fases/FASE_1d.md`. Aplazado a la revisión final: restauración desde el pendrive real y scripts de Windows en el PC (DISENO §17, pendientes 11 y 12).
  - Tests: cifrar y descifrar ida y vuelta, rotación y contraseña incorrecta.
- **Hecho cuando:** se hace una **restauración completa** sobre una base vacía, desde el pendrive y desde OneDrive, y los datos coinciden; con el pendrive desconectado, el aviso aparece y OneDrive sigue funcionando.
- **Mensaje para empezar:** `Empezamos la Fase 1d de Caudal (backups + accesos directos). Sigue CLAUDE.md.`

---

### Fase 2: control del gasto
- **Prerrequisitos:** 1d.
- **Necesito de Gerard:** presupuestos por categoría y objetivo de patrimonio (puede ser aproximado).
- **Entregables:** presupuestos mensuales (OK / Al límite ≥ 90 % / Superado), avisos (presupuesto superado, gasto muy por encima de la media de 3 meses, nuevo recurrente), detección de recurrentes (mismo concepto, importe ±10 %, periodicidad mensual o anual), selector de mes y comparativa con el anterior, objetivo de patrimonio con hitos. Con tests de recurrentes y avisos.
- **Hecho cuando:** Movimientos y Patrimonio se parecen a la maqueta completa con datos reales.
  - **Hecho (2026-11-02):** detalle en `docs/fases/FASE_2.md`. Aplazado a la revisión final: la comprobación con datos reales (DISENO §17, pendiente 11).
- **Mensaje para empezar:** `Empezamos la Fase 2 de Caudal (control del gasto). Sigue CLAUDE.md.`

---

### Fase 3: patrimonio e inversiones
- **Prerrequisitos:** 2.
- **Necesito de Gerard:** la lista de productos que tiene (ISIN o ticker y tipo: ETF o cripto), **sin cantidades**, para probar el buscador y los precios.
- **Entregables:**
  - Modelos `products`, `investment_operations`, `prices`, `manual_valuations` (la tabla `goals` ya existe desde la Fase 2); cuentas `mixed` (Trade Republic) e `investment` (Scalable), las dos con **alta manual** (sin importador).
  - `app/prices/`: cliente de Yahoo (Morningstar y CoinGecko solo cuando haya un fondo o una cripto) con tiempo de espera, reintentos y caché; histórico; tarea cada `PRICE_REFRESH_MIN`; actualización al abrir si los precios tienen más de `PRICE_MAX_AGE_HOURS`; "último precio conocido" + aviso si está desactualizado. Solo se envían identificadores.
  - Buscador por ISIN, ticker o nombre, que comprueba que hay precio antes de guardar.
  - `app/investments/`: FIFO (lotes), plusvalía latente y realizada, **XIRR** (Newton con bisección de respaldo, o `pyxirr`), rentabilidad por año, peor caída, comparativa con IWDA / SXR8 / XEON repitiendo los flujos, TER anual, aportaciones y racha.
  - Formulario "+ Añadir compra / venta" (vía principal) con **duplicar operación**. Importador: plantilla Excel/CSV (`plantilla_inversiones.py`, para el historial). El de RUMBO (`cartera.json`) se descartó: Gerard no ha usado RUMBO. **No** hay importadores de Trade Republic ni Scalable. Si se copia código de RUMBO: mantener su aviso MIT en `THIRD_PARTY_NOTICES.md`.
  - **Pestaña Inversiones** completa y **Patrimonio** con inversiones (evolución apilada, entidades con invertido + efectivo, reparto por tipo).
  - Tests: FIFO con ventas parciales, XIRR contra casos calculados a mano (y contra `XIRR` de Excel), dividendos, precio desactualizado, divisas.
- **Hecho cuando:** el valor de la cartera difiere menos del 1 % del que muestran los brokers el mismo día; los tests de FIFO y XIRR pasan; la pestaña se parece a la maqueta.
  - **Hecho (2026-11-05):** detalle en `docs/fases/FASE_3.md`. Aplazado a la revisión final: la comparación con los brokers con datos reales y las pruebas con Yahoo real (DISENO §17, pendiente 11).
- **Mensaje para empezar:** `Empezamos la Fase 3 de Caudal (patrimonio e inversiones). Te paso la lista de productos que tengo (sin cantidades). Sigue CLAUDE.md.`

---

### Fase R: puesta en marcha (uso real de Gerard en el Mac y en el PC)
- **Por qué:** decisión de Gerard (2026-11-05): antes de la parte de los padres, usar ya **lo suyo** (imagin, Wise, Trade Republic y Scalable) con datos reales, **tanto en el MacBook como en el PC de casa**. La Fase 4 queda para después.
- **Cómo (DISENO §15, Fase R):** una instancia real en cada equipo, sincronizadas por los **backups cifrados** en una carpeta de **Google Drive** (cuenta de Google solo para Caudal, en modo «duplicar archivos»): al cerrar se hace backup y se deja un **candado** «cerrado en el Mac, versión N»; al abrir, si hay una versión más nueva y no hay cambios locales sin copia, **se restaura sola**. Si el candado dice «abierto en el otro equipo», no arranca (salvo forzar). Si la última copia aún no ha bajado, espera. Si los dos tienen cambios, pregunta y guarda las dos. Si la copia es de un esquema más nuevo, pide `git pull` antes.
- **Prerrequisitos:** 3. El pendrive `Gerard`. La cuenta de Google de Caudal creada (con verificación en dos pasos).
- **Necesito de Gerard:** las salidas de los comandos y, si algo falla con datos reales, **una fila de ejemplo inventada** con el mismo formato (nunca datos reales en el chat). La `BACKUP_PASSWORD` definitiva solo en sus `.env` (la misma en los dos equipos) y apuntada en papel.
- **Pasos (cada uno con su commit si cambia código):**
  1. **R.1 · Preparar los dos equipos:** Drive para ordenadores con la cuenta de Caudal en modo «duplicar» y la carpeta `CaudalBackups`; comprobar que Docker la monta en el Mac y en el PC; `.env` real en cada uno (`DEVICE_NAME=mac` / `pc`, ruta de Google Drive en lugar de OneDrive UdL); borrar las BD de pruebas; separar en el Mac la instancia de desarrollo de la real (pendiente 9); comprobar que Docker monta el pendrive en Windows (pendiente 12).
  2. **R.2 · Sincronización:** candado, número de versión, espera a Google Drive, conflictos y versión del esquema, en los scripts de abrir y cerrar del Mac y del PC, con tests de cada caso.
  3. **R.3 · Backups de verdad:** restauración real desde el pendrive y desde Google Drive, y el cambio Mac → PC → Mac probado de punta a punta (criterios aplazados de la 1d).
  4. **R.4 · Movimientos reales:** importar varios meses de imagin y Wise, pasar por Revisar y ajustar reglas (pendiente 10 y criterios de la 1c y la 2).
  5. **R.5 · Inversiones reales:** cuentas, productos y el historial con la plantilla; comparar con Trade Republic y Scalable el mismo día (criterio de la 3).
  6. **R.6 · Arreglos:** corregir lo que falle o moleste en el uso real, con tests y ejemplos inventados.
  7. **R.7 · Servidor en casa (2026-12-01):** la instancia real pasa a la torre (Debian 13, Docker, `docker-compose.server.yml`, `scripts/linux/`), con el pendrive `CAUDAL`, rclone a Google Drive (`CaudalServidor`) y acceso por Tailscale. Hecho el 2026-12-02, también el Mac (R.7d). Detalle en `docs/fases/FASE_R.md` (secciones 10 y 11). Desde aquí, la R.4 y la R.5 se hacen en `http://caudal:8080`.
- **Hecho cuando:** Gerard usa Caudal con sus datos reales en la torre, desde el PC, el Mac y el móvil (también fuera de casa); se ha restaurado un backup real desde el pendrive y desde Google Drive; tras importar un mes, todo lo que no es Bizum queda categorizado; el valor de la cartera difiere menos del 1 % del de los brokers. Lo de los padres sigue en el pendiente 11.
- **Mensaje para empezar:** `Seguimos con la Fase R de Caudal (servidor en casa con Tailscale; quedan la R.4, la R.5 y la R.6). Sigue CLAUDE.md.`

---

### Fase 4: los padres
- **Prerrequisitos:** 3 (o 2, si se quiere adelantar; no depende de inversiones).
- **Necesito de Gerard:** ejemplos **inventados** de CaixaBank y Sabadell.
- **Entregables:** importadores de CaixaBank y Sabadell; **asistente genérico** de importación con formatos guardados (`import_formats`); **Ajustes → Usuarios** (crear, desactivar, restablecer contraseña; solo admin); repaso de usabilidad (textos claros, botones grandes, uso en móvil por la red de casa).
- **Hecho cuando:** los padres importan y revisan un mes **solos**, desde su dispositivo.
- **Mensaje para empezar:** `Empezamos la Fase 4 de Caudal (los padres). Te adjunto los ejemplos inventados. Sigue CLAUDE.md.`

---

### Fase 5: inteligencia y extras
- **Prerrequisitos:** 4 (salvo la parte adelantada, que solo necesita la 3).
- **Terminada (2026-11-30):** detalle en `docs/fases/FASE_5.md`. El modelo local (Ollama) se cambió por un clasificador Naive Bayes propio; la multidivisa en Wise, aplazada.
- **Elegido por Gerard (2026-11-26), adelantado a la Fase 4:** notas y etiquetas en los movimientos, deshacer importación, exportar (Excel + «Imprimir / Guardar como PDF» del navegador, sin dependencias nuevas), tema oscuro y «solo largo plazo». Queda para después de la 4: previsión, ganancias por año, modelo local y multidivisa.
- **Entregables (Gerard elige y prioriza al empezar):** previsión del gasto del mes siguiente (media móvil + recurrentes); sugerencias de categoría con un **modelo local** (Ollama, opcional y desactivable; **nunca** APIs externas con datos reales); exportar informes (PDF / Excel); ganancias realizadas por año (informativo); multidivisa en Wise; etiquetas, notas, deshacer importación, tema oscuro, "solo largo plazo".
- **Hecho cuando:** lo elegido funciona, con tests.
- **Mensaje para empezar:** `Empezamos la Fase 5 de Caudal. Repasa los extras y ayúdame a priorizar. Sigue CLAUDE.md.`

---

### Fase 6: migración a Mac
- **Estado:** el Mac ya está preparado para desarrollar (sección 16.1 de DISENO) y desde la **Fase R** tiene también instancia real, sincronizada con el PC. Esta fase queda solo si algún día se deja el PC y todo pasa al Mac.
- **Prerrequisitos:** 1d como mínimo.
- **Pasos:** sección 16.2 de DISENO. Comprobar los scripts `.command`, la ruta de OneDrive en el Mac, `/Volumes/Gerard` y que las imágenes de Docker funcionan en ARM.
- **Hecho cuando:** se restaura el último backup en el Mac y los totales coinciden con los del PC.
- **Mensaje para empezar:** `Empezamos la Fase 6 de Caudal (migración a Mac). Sigue CLAUDE.md.`

---

### Fase 7 (opcional): versión para el CV
- **Entregables:** generador de **datos 100 % inventados**, instancia demo separada, README público en GitHub con capturas, CI (GitHub Actions: lint + tests + build), licencia, despliegue de la demo. **Nunca** se conecta a la instancia real.
- **Mensaje para empezar:** `Empezamos la Fase 7 de Caudal (versión demo para el CV). Sigue CLAUDE.md.`

## 8. Proyecto terminado

El proyecto se da por **terminado** (v1.0) cuando:
- [ ] Las fases 0 a 4 están cerradas y la 6 hecha (si ya hay Mac).
- [ ] Gerard y sus padres lo usan al menos **un mes seguido** importando sus extractos.
- [ ] Se ha probado una **restauración real** de backup.
- [ ] Todos los tests pasan y el README describe la instalación y el uso reales.
- [ ] `CHANGELOG.md` tiene la entrada `1.0.0`.

**Después del 1.0 (mantenimiento):**
- Si un banco cambia el formato del extracto: pedir un ejemplo inventado nuevo, ajustar el importador y añadir el test.
- Si una fuente de precios deja de funcionar: cambiar de fuente sin tocar los cálculos (por eso `app/prices/` está aislado).
- Revisar las dependencias cada pocos meses.
- **Nube de los backups:** desde la Fase R, Google Drive (cuenta solo para Caudal). En la torre, rclone sube `/srv/caudal/nube` a `CaudalServidor`. Si algún día se cambia de proveedor, basta con cambiar el destino de rclone (o `CLOUD_DIR` en los `.env` del Mac y el PC) y la etiqueta `LABELS` de `app/backup/service.py`, y copiar ahí los backups.
- **Servidor en casa:** actualizar tras cada push con `bash scripts/linux/actualizar.sh`; mirar de vez en cuando `bash scripts/linux/estado.sh`. Si la torre falla, rehacerla con `docs/fases/FASE_R.md` (sección 10.2) y restaurar el último backup.

## 9. Formato de CHANGELOG.md

```markdown
## [0.2.0] – AAAA-MM-DD · Fase 1b
### Añadido
- Importadores de imagin y Wise con detección de duplicados.
### Cambiado
- …
### Corregido
- …
### Notas
- Decisiones o pendientes que salen de esta fase.
```

Versiones: Fase 0 = `0.0.1`, Fase 1a = `0.1.0`, 1b = `0.2.0`, 1c = `0.3.0`, 1d = `0.4.0`, 2 = `0.5.0`, 3 = `0.6.0`, R = `0.6.1`, 4 = `0.7.0`, 5 = `0.8.0`, proyecto terminado = `1.0.0`.

## 10. Reglas que no se rompen nunca

1. **No pidas ni uses datos reales.** Si Gerard pega datos reales, avísale y no los reutilices. Los ejemplos, siempre inventados.
2. **No inventes formatos** de bancos ni de brokers: pide un ejemplo.
3. **Nunca** expongas la app a internet ni sugieras abrir puertos. Desde fuera de casa se entra **solo por Tailscale** (red privada entre los dispositivos de Gerard; nada de Funnel ni de compartir la máquina con otras cuentas).
4. **Nunca** envíes datos financieros a APIs externas (tampoco a IAs). Para los precios, solo identificadores.
5. **Nunca `float`** para el dinero.
6. **Cada consulta filtra por usuario.** Todo endpoint nuevo lleva su test de aislamiento.
7. **Contraseñas y secretos solo en `.env`**, nunca en el código, en el chat ni en git.
8. **No des la fase por terminada** sin repasar sus criterios de "hecho".
9. Caudal **no da recomendaciones de inversión**: muestra datos.
