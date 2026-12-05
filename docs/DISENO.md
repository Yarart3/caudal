# Caudal: documento de diseño

> **Fuente de verdad de las decisiones del proyecto** (qué se hace y por qué). La presentación general está en `README.md` y la forma de trabajar de Claude, fase a fase, en `CLAUDE.md`. Si una decisión cambia, se actualiza aquí.

- **Nombre de la app:** **Caudal** (el dinero que fluye y, a la vez, el patrimonio que se acumula)
- **Autor:** Gerard
- **Estado:** Fase 3 terminada y **Fase 5 terminada** (salvo la multidivisa en Wise, aplazada). En curso: **Fase R** (R.1 a R.3 y R.7 hechas: desde el 2026-12-02 la instancia real vive en un **servidor en casa** con acceso por Tailscale; R.7d, el Mac, también; quedan R.4 a R.6, con los datos reales de Gerard). **Fase 4 en pausa** desde el 2026-11-30 (hecha la 4.1, gestión de usuarios): primero tiene que funcionar lo de Gerard. La Fase 7 (versión para el CV) va cuando todo funcione
- **Maqueta visual (referencia oficial del diseño):**
  - `maqueta/caudal-maqueta.html`: se abre con doble clic en el navegador, sin depender de Claude.
  - Versión editable en Claude Design: https://claude.ai/artifact/DXDvWvm4wy3PE4RYRtcckQ (privada, solo la ve Gerard; para usarla como app, pulsar ▶ Play).
- **Cómo trabaja Claude cada fase:** `CLAUDE.md` · **Cómo montar el proyecto en Claude:** `INSTRUCCIONES_PROYECTO_CLAUDE.md`.

---

## Índice

1. [Objetivo](#1-objetivo)
2. [Resumen de decisiones](#2-resumen-de-decisiones)
3. [Las tres pestañas](#3-las-tres-pestañas)
4. [Usuarios, inicio de sesión y privacidad entre usuarios](#4-usuarios-inicio-de-sesión-y-privacidad-entre-usuarios)
5. [Cuentas, bancos y brokers](#5-cuentas-bancos-y-brokers)
6. [Formatos de los extractos bancarios](#6-formatos-de-los-extractos-bancarios)
7. [Inversiones](#7-inversiones)
8. [Qué se guarda (modelo de datos)](#8-qué-se-guarda-modelo-de-datos)
9. [Lógica automática](#9-lógica-automática)
10. [Arquitectura y stack](#10-arquitectura-y-stack)
11. [Arranque y parada (Docker solo cuando quieras)](#11-arranque-y-parada-docker-solo-cuando-quieras)
12. [Copias de seguridad (pendrive + Google Drive)](#12-copias-de-seguridad-pendrive--google-drive)
13. [Seguridad y privacidad](#13-seguridad-y-privacidad)
14. [La maqueta](#14-la-maqueta)
15. [Roadmap por fases](#15-roadmap-por-fases)
16. [Paso a Mac](#16-paso-a-mac)
17. [Pendientes y decisiones abiertas](#17-pendientes-y-decisiones-abiertas)
18. [Referencias](#18-referencias)
19. [Instrucciones para Claude en este proyecto](#19-instrucciones-para-claude-en-este-proyecto)

---

## 1. Objetivo

Una aplicación **útil de verdad** para controlar **todo el dinero** de Gerard y de sus padres en un solo sitio:

- **Patrimonio:** cuánto se tiene en total (cuentas + inversiones) y cómo evoluciona.
- **Movimientos:** en qué se gasta y qué entra cada mes, **importando los extractos** del banco en lugar de introducir todo a mano. La app detecta sola si cada movimiento es un gasto o un ingreso y lo **categoriza**.
- **Inversiones:** la cartera de Trade Republic y Scalable Capital, con **precios actualizados automáticamente**, plusvalías, rentabilidad y comparativa con un indexado.

Funciona en un **servidor en casa** (una torre vieja con Debian, desde el 2026-12-02), y se usa desde el PC, el MacBook y el móvil, también fuera de casa, por **Tailscale**. No se publica nada en internet ni se paga nada al mes (solo la luz de la torre, unos 2–3 €).

**De momento no es un proyecto para el CV.** Si más adelante se quiere enseñar, se hará una versión demo aparte con datos inventados (Fase 7).

---

## 2. Resumen de decisiones

| Tema | Decisión |
|---|---|
| Nombre | **Caudal** |
| Dónde funciona | Desde el 2026-12-02 (Fase R, R.7), la instancia real está en un **servidor en casa**: una torre vieja con **Debian 13**, siempre encendida. El PC (Windows) y el MacBook Air M5 quedan para desarrollar, cada uno con su instancia de datos inventados. Del 2026-11-05 al 2026-12-01 hubo una instancia real en el Mac y otra en el PC, sincronizadas por los backups. La nube solo guarda backups cifrados. |
| Cómo se ejecuta | Docker Engine en la torre, con `restart: unless-stopped`: **arranca sola** al encender la torre, también tras un corte de luz. En el Mac y el PC, Docker Desktop con los accesos directos "Caudal" y "Cerrar Caudal", solo para desarrollar. |
| Acceso | `http://caudal:8080` desde cualquier dispositivo de Gerard con **Tailscale** (red privada cifrada entre sus dispositivos, sin abrir puertos), en casa o fuera. Administración por `ssh gerard@caudal`, solo con clave. |
| Usuarios | Inicio de sesión con usuario y contraseña. Dos usuarios: `gerard` (admin) y `padres`. Se pueden añadir más. |
| Privacidad entre usuarios | **Cada uno ve solo lo suyo.** No hay vista conjunta. |
| Pestañas | **1. Patrimonio** (portada) · **2. Movimientos** · **3. Inversiones** |
| Cuentas de Gerard | **imagin** y **Wise** (gasto) · **Trade Republic** (efectivo remunerado + ETFs + cripto) · **Scalable Capital** (ETFs). Los dos se llevan **a mano** |
| Cuentas de los padres | **CaixaBank** y **Sabadell** (formatos pendientes) |
| Datos visibles por movimiento | **Cuenta, Concepto, Fecha, Importe** (+ Categoría, asignada automáticamente) |
| Gasto o ingreso | Lo deduce la app por el **signo del importe** |
| Precios de inversiones | Automáticos con **Yahoo Finance** (ETFs, acciones, ETC y divisas), con retraso de ~15 min en bolsa. Morningstar (fondos) y CoinGecko (cripto) se añadirán cuando haya un producto que los necesite (Fase 3) |
| Backups | Automáticos y **cifrados**, en el **pendrive** `CAUDAL`, siempre conectado a la torre, y en **Google Drive** (cuenta solo para Caudal; los sube rclone a la carpeta `CaudalServidor`). Hasta la Fase R, OneDrive de la UdL |
| IA | En las primeras fases no se usa IA externa con datos reales. Si más adelante se usa un modelo, será **local**. |
| Stack | PostgreSQL + FastAPI (Python) + React (Vite; gráficos en CSS como la maqueta), con Docker Compose |

---

## 3. Las tres pestañas

La app abre siempre en **Patrimonio**. Cada pestaña responde a una pregunta distinta.

### 3.1 Patrimonio (portada): "¿cuánto tengo y cómo evoluciona?"
- **Indicadores:** Patrimonio neto · Liquidez · Inversiones (con plusvalía) · Ahorro este mes.
- **Evolución del patrimonio** a 12 meses (barras apiladas: inversiones + liquidez).
- **Patrimonio por entidad** (imagin, Wise, Trade Republic, Scalable…), separando lo invertido del efectivo.
- **Reparto por tipo:** ETFs, acciones, cripto, fondo monetario, efectivo.
- **Objetivo de patrimonio** con hitos (25.000 €, 50.000 €, 100.000 €…).

### 3.2 Movimientos: "¿en qué gasto y qué entra cada mes?"
- **Indicadores:** Dinero en cuentas · Ingresos del mes · Gastos del mes (vs mes anterior) · Tasa de ahorro.
- **Ingresos vs gastos** a 12 meses y **gasto por categoría**.
- **Presupuestos** por categoría (OK / Al límite / Superado) y **avisos**.
- **Tabla de movimientos** con buscador y etiquetas Auto / Revisar / Manual / Interna.
- **Pagos recurrentes** detectados.
- **Importar extracto** y **añadir movimiento manual**.

### 3.3 Inversiones: "¿cómo va mi cartera?"
- **Barra de estado de precios:** última actualización, qué va con retraso, botón "↻ Actualizar precios".
- **Indicadores:** Valor de las inversiones · Plusvalía (€ y %) · Rentabilidad anual (TIR) · Aportado en 12 meses.
- **Mis posiciones:** producto + ISIN, broker, participaciones, precio medio, precio actual (con etiqueta "~15 min", "En vivo" o "Cierre"), valor, plusvalía y peso.
- **Aportaciones** mes a mes y racha.
- **"¿Y si todo fuera a un indexado?"**: tus mismas aportaciones, en las mismas fechas, en MSCI World, S&P 500 o un monetario.
- **Intereses y dividendos.**
- Si el usuario no tiene inversiones (los padres, de momento), aparece vacía con el botón "Añadir cuenta de inversión".

---

## 4. Usuarios, inicio de sesión y privacidad entre usuarios

### Flujo de entrada
1. Al abrir la app aparece **"¿Quién entra?"** con una tarjeta por usuario (Gerard / Padres).
2. Al elegir una tarjeta se pide la **contraseña**.
3. Al entrar se abre la pestaña **Patrimonio** de ese usuario, **con solo sus datos**.
4. Arriba a la derecha está el usuario y **"Cerrar sesión"**.

### Usuarios iniciales

| Usuario | Quién | Cuentas | Rol |
|---|---|---|---|
| `gerard` | Gerard | imagin, Wise, Trade Republic, Scalable Capital | **admin** (crea usuarios y restablece contraseñas) |
| `padres` | Padres (cuenta compartida) | CaixaBank, Sabadell | normal |

- **Primer arranque:** un asistente crea `gerard` (admin) y `padres` y pide sus contraseñas: al menos 8 caracteres, repetidas para evitar erratas y **distintas** entre los dos usuarios. Solo funciona con la base de datos sin usuarios.
- **Más usuarios en el futuro** (por ejemplo, la hermana): *Ajustes → Usuarios → Nuevo usuario*. Cada usuario nuevo empieza vacío, con sus propias cuentas, categorías, reglas e inversiones.
- **Contraseña olvidada:** el admin la restablece desde *Ajustes → Usuarios*. Si es la del propio admin, se usa el script `Restablecer contraseña` (`.bat` / `.command`).

### Seguridad del inicio de sesión
- Las contraseñas se guardan como **hash Argon2**, nunca en texto plano.
- Sesión en **cookie `HttpOnly` + `SameSite=Strict`**, que **caduca tras 30 minutos sin actividad**. La cookie no lleva `Secure` porque la app va por HTTP en la red de casa.
- **Las sesiones se guardan en la base de datos** (tabla `sesiones`), y de cada una solo el **hash SHA-256 del token**: quien lea la base de datos o un backup no puede usarlas. Cerrar sesión la borra de verdad.
- El error de inicio de sesión es el mismo si falla el usuario o la contraseña, y tarda lo mismo, para no revelar qué usuarios existen.
- **Bloqueo de 5 minutos tras 5 intentos fallidos**, por usuario. Mientras dura, tampoco se entra con la contraseña correcta.
- **La separación entre usuarios la aplica el servidor:** cada consulta va filtrada por el usuario de la sesión. Pedir un recurso de otro usuario da **404** (como si no existiera), no 403.

### Privacidad entre usuarios
- **Cada uno lo suyo.** No existe la vista conjunta.
- Cuentas, movimientos, categorías, reglas, presupuestos, inversiones y objetivos son **independientes por usuario**.
- Un Bizum de los padres a Gerard es **gasto para los padres** e **ingreso para Gerard**. Es correcto, porque son finanzas separadas.

---

## 5. Cuentas, bancos y brokers

| Usuario | Cuenta | Tipo | Aparece en | Estado del formato |
|---|---|---|---|---|
| gerard | imagin | Gasto | Movimientos + Patrimonio (liquidez) | ✅ conocido |
| gerard | Wise | Gasto + saldo en fondo monetario | Movimientos + Patrimonio (liquidez, "fondo monetario") | ✅ conocido |
| gerard | Trade Republic | **Mixta**: efectivo remunerado + cartera (ETFs y cripto). La tarjeta casi no se usa | Movimientos (efectivo) + Inversiones (cartera) + Patrimonio | ✍️ **a mano** (sección 6.3) |
| gerard | Scalable Capital | Inversión (ETFs) | Inversiones + Patrimonio | ✍️ **a mano** (sección 6.3) |
| padres | CaixaBank | Gasto | Movimientos + Patrimonio | ⏳ falta un ejemplo |
| padres | Sabadell | Gasto / ahorro | Movimientos + Patrimonio | ⏳ falta un ejemplo |

**Tipos de cuenta en la app:**
- **gasto:** sus movimientos van a la pestaña Movimientos; su saldo cuenta como liquidez.
- **inversión:** sus operaciones van a Inversiones; su efectivo cuenta como liquidez.
- **mixta** (Trade Republic): los ingresos, las retiradas y los intereses del efectivo van a Movimientos; las compras y ventas de valores, a Inversiones. En Trade Republic todo se apunta **a mano**.

**El fondo monetario de Wise** cuenta como **liquidez** (marcado "fondo monetario"): es dinero disponible para gastar, no una inversión a largo plazo.

**Intereses estimados (R.6o, 2026-12-04):** el fondo rinde cada día y Wise no lo apunta en el extracto (el «Saldo corriente» no lo incluye), así que la app del banco enseña más que Caudal. En **Ajustes → Intereses de las cuentas** se pone el **interés anual por periodos** (`interest_rates`: desde una fecha, en %) y, cuando se quiera, el **saldo real** que enseña la app del banco un día (`interest_adjustments`). Caudal estima cada día `I(d) = I(d−1) + max(0, saldo(d−1) + I(d−1)) × ((1 + t/100)^(1/365) − 1)`; un día con ajuste, `I(d) = saldo real − saldo de los movimientos`. Cada día cuenta desde las 00:00 (Madrid). Los intereses **no son movimientos**: solo suben el saldo (Patrimonio, «Dinero en cuentas», evolución), no cuentan como ingreso ni aparecen en Revisar. En «Patrimonio por entidad» se ve la parte estimada. Sirve para cualquier cuenta que no sea solo de inversión (también el efectivo remunerado de Trade Republic). Cálculo en `app/dashboard/interest.py`; migración 0014.

> ⚠️ **Los ejemplos usan siempre datos inventados.** Los archivos de `samples/` se hacen copiando un extracto real, dejando unas pocas filas que cubran los casos de prueba y cambiando conceptos, importes, nombres e IDs, **sin tocar el formato**.

---

## 6. Formatos de los extractos bancarios

### 6.0 Cómo se importa y cómo se reconoce cada archivo
- **El extracto se sube tal cual lo da el banco.** No hay que borrar columnas ni filas, ni editarlo en Excel. Solo se editan los ejemplos de `samples/`, porque van al repositorio y tienen que ser inventados.
- **Las columnas se leen por el nombre de la cabecera, no por su posición.** Se usan las que indica cada sección y las demás se ignoran. Si el banco añade o reordena columnas, sigue funcionando. Si falta una columna necesaria, la importación se detiene con un mensaje claro (*"No se encuentra la columna «Importe»"*).
- **Al importar, el usuario elige la cuenta** (cada cuenta sabe de qué banco es) y la app **comprueba que el archivo es de ese banco** antes de leer nada:
  - **imagin:** una sola hoja con las cabeceras `Concepto`, `Fecha`, `Importe` y `Saldo` en la fila 1.
  - **Wise:** hoja `All transactions` con, al menos, `Documento de identidad`, `Fecha`, `Cantidad` y `Divisa`.
  - Si no coincide, avisa sin importar nada: *"Este archivo parece de Wise, pero has elegido la cuenta imagin"*.

### 6.1 imagin
- **Cómo se descarga:** app/web de imagin → Movimientos → descargar → **Excel** (también ofrece PDF, que no se usa; **no hay CSV**). Archivo `extractDocument_AAAAMMDD.xlsx`.
- **Formato:** Excel `.xlsx`, una hoja, **cabeceras en la fila 1** (no hay filas que saltar). Del más reciente al más antiguo. **Todas las celdas son texto** (confirmado en la Fase 0).

| Columna | Ejemplo (inventado) | Notas |
|---|---|---|
| `Concepto` | `BIZUM ENVIAT` / `BIZUM REBUT` / `BON AREA` / `WWW.AMAZON` / `enviament de dine` / `TRANSFER IMMEDIATA` | En **catalán** y **no siempre en mayúsculas**. Puede venir **cortado** (`enviament de dine` = transferencia enviada, sin destinatario). `TRANSFER IMMEDIATA` = transferencia recibida. |
| `Fecha` | `29/09/2026` | **Texto** con formato `dd/mm/aaaa`. Por robustez, aceptar también una fecha de Excel si algún día cambia. |
| `Importe` | `-23,00EUR` / `69,73EUR` | **Texto con la divisa pegada y siempre dos decimales:** quitar `EUR`, quitar los puntos de miles y cambiar la coma decimal por punto. Negativo = gasto. |
| `Saldo` | `42,46EUR` | Mismo formato. **No se guarda**: se usa para la huella anti-duplicados y para comprobar que no falta ningún movimiento. |

### 6.2 Wise
- **Cómo se descarga:** web de Wise → Estados de cuenta → Excel. Archivo `statement_<número>_EUR_<desde>_<hasta>.xlsx` (**uno por divisa**).
- **Formato:** `.xlsx`, hoja **`All transactions`**, **cabeceras en la fila 1**, 32 columnas. Fechas = fechas reales de Excel; importes = números. Del más reciente al más antiguo. Algunas celdas vacías vienen como **texto vacío** (`''`) y no como celda vacía: tratar los dos casos igual (confirmado en la Fase 0).

**Columnas que se usan:**

| Columna | Ejemplo (inventado) | Uso |
|---|---|---|
| `Documento de identidad` | `CARD-123456` | **ID de la transacción** (no es un DNI) → huella anti-duplicados |
| `Fecha` | `25/09/2026` | Fecha |
| `Fecha y hora` | `25/09/2026 13:42:55.294` | Opcional: ordenar movimientos del mismo día |
| `Cantidad` | `-2.08` | Importe (negativo = gasto) |
| `Divisa` | `EUR` | En la Fase 1 solo EUR |
| `Descripción` | `Transacción con tarjeta de 2,08 EUR emitida por ...` | Concepto de respaldo |
| `Comercio` | `Tienda Ejemplo CIUDAD` | **Concepto preferente** |
| `Nombre del pagador` / `Nombre del beneficiario` | `Nombre Ejemplo` | Concepto si no hay comercio |
| `Tipo de transacción` | `DEBIT` / `CREDIT` | Comprobar el signo |
| `Tipo de detalles de transacción` | `CARD`, `DEPOSIT`, `TRANSFER`… | Detectar transferencias y conversiones. Un ingreso desde imagin llega como `CREDIT` + `DEPOSIT` |
| `Referencia del pago` | `enviament de diners - imaginBank` | **Solo para detectar** transferencias desde imagin (contiene `imaginBank`); no se guarda |
| `Cambiar desde` / `Cambiar a` / `Tipo de cambio` | | Conversiones de divisa = transferencia interna |
| `Comisiones totales` | `0` | Opcional |

**Concepto en Wise:** `Comercio` → si está vacío, `Nombre del beneficiario` (gasto) o `Nombre del pagador` (ingreso) → si también está vacío, `Descripción`.

**Se ignoran y no se guardan:** `Referencia del pago` (solo se usa para detectar transferencias), `Saldo corriente` (solo para verificar), `Número de cuenta del beneficiario`, `Últimos cuatro dígitos de la tarjeta`, `Nombre completo del titular de la tarjeta`, `Archivo adjunto`, `Nota`, y **todas las columnas del fondo** (`Tipo/Valor de ID del activo negociado` [ISIN], `Unidades negociadas`, `Tipo de negociación` [SELL], precios unitarios, `Tipo de cambio efectivo`, `Valor convertido`).

> Cada pago con tarjeta de Wise **vende participaciones del fondo monetario** para cubrir el pago. Eso es solo la mecánica de Wise y **no es un gasto aparte**. En el extracto, la venta aparece **en la misma fila** que el pago (columnas del fondo rellenas, `Tipo de negociación` = `SELL`), no en una fila propia: se ignoran esas columnas y la fila es un gasto normal. Si aparecen filas propias de intereses o de compra/venta del fondo, se marcan como **rendimiento** o **transferencia interna**.

### 6.3 Trade Republic y Scalable Capital: se llevan a mano
- **Decisión (Fase 0):** **no hay importadores** para estos dos brokers. Los extractos que dan a Gerard no incluyen las inversiones, y el volumen es pequeño (compras puntuales, sin planes de inversión periódicos), así que es más sencillo y fiable apuntarlo a mano.
- **Trade Republic, efectivo remunerado:** cada movimiento se apunta a mano en **Movimientos**, como en una cuenta de gasto: ingresos (por ejemplo, desde imagin), retiradas e **intereses de cada mes** (categoría *Intereses*). La tarjeta de Trade Republic casi no se usa; si algún día se usa, el gasto se apunta igual.
- **Trade Republic, cartera:** ETFs y **cripto** (precio de CoinGecko), con el formulario de compra / venta (sección 7.4).
- **Scalable Capital:** solo ETFs, con el mismo formulario o **subiendo tal cual el CSV de transacciones** que exporta Scalable desde la web (Broker → Transacciones → Exportar), en Inversiones → Importar historial (R.6c, 2026-12-02). Se reconoce por sus columnas (`date;time;status;reference;description;assetType;type;isin;shares;price;amount;fee;tax;currency`). Compra: importe = `|amount| + fee + tax` (en el CSV, `amount` no lleva la comisión). Venta (`shares` viene en positivo): importe = `amount − fee − tax`. `Distribution` = dividendo. Se saltan las canceladas, los `Security transfer` (cambios de depósito que se anulan), los ingresos y las retiradas de dinero. Un tipo desconocido de un valor es un error de la fila. El formato se vio con un script que enseña solo la forma de cada columna, sin leer los datos reales; los tests usan un CSV inventado.
- **Para cargar el historial de golpe** (las compras anteriores a empezar a usar Caudal) se puede usar la **plantilla de Excel/CSV** propia (sección 7.4).
- **Trade Republic, cartera:** también se puede subir tal cual su **«Exportar transacciones»** (app → perfil → Extractos de cuenta; no el «Extracto de cuenta», que es el PDF volcado a texto), en Inversiones → Importar historial (R.6d, 2026-12-03). Se reconoce por sus columnas (`datetime,date,account_type,category,type,asset_class,name,symbol,shares,price,amount,fee,tax,currency,…,transaction_id,…`), con comas y decimales con punto. `symbol` es el ISIN, o el ticker en las cripto (`DOGE`): una cripto de Caudal con símbolo de Yahoo `DOGE-EUR` responde también a `DOGE`. Solo se leen `BUY` (importe = `|amount| + |fee| + |tax|`), `SELL` (`shares` y `fee` en negativo; importe = `amount − |fee| − |tax|`) y `DIVIDEND` (`amount`, ya en euros). Se saltan `MIGRATION` (cambios de depósito que se anulan) y todo el efectivo: intereses, tarjeta, transferencias, regalos y Saveback, que siguen llevándose en Movimientos. `shares` trae 10 decimales: se redondea a 8 y, si se pierde algo, la fila da error. Un tipo desconocido en una fila de valores es un error.

### 6.4 CaixaBank y Sabadell (padres)
- **Pendiente:** un ejemplo de cada uno con datos inventados (cabeceras + 2 o 3 filas, tal cual). Anotar cuántas filas hay antes de las cabeceras.

### 6.5 Asistente de importación genérico
Para cualquier banco nuevo: se sube el archivo y se indica qué columna es la **fecha**, el **importe** (o cargo + abono) y el **concepto**, cuántas filas hay que **saltar** y el formato de la fecha y los decimales. La app **recuerda el formato**.

---

## 7. Inversiones

### 7.1 Qué se puede registrar
ETFs, acciones, fondos indexados, cripto, planes de pensiones, depósitos, oro… Para lo que no cotiza o no tiene precio en internet (plan de pensiones, depósito), se usa **"valor anotado a mano"**: se anota su valor con fecha, por ejemplo una vez al mes.

### 7.2 Productos y operaciones
- **Producto:** nombre, **ISIN** o ticker, tipo (ETF, acción, fondo, cripto, plan, materia prima, otro), divisa, fuente del precio y TER (comisión anual) si se conoce.
- **Operación:** fecha, cuenta (broker), producto, tipo (**compra**, **venta**, **dividendo**, **comisión**), participaciones e **importe total en euros** (en una compra, lo que salió de la cuenta con comisiones incluidas; en una venta o dividendo, lo que entró).
- **Buscador por ISIN, ticker o nombre:** antes de guardar comprueba que el producto tiene precio y rellena tipo, divisa y TER.

### 7.3 Precios
| Tipo | Fuente | Frescura |
|---|---|---|
| ETFs y acciones | Yahoo Finance | ~15 min de retraso |
| Fondos | Morningstar | Valor liquidativo del cierre (1 vez al día, con 1–2 días de retraso) |
| Cripto | CoinGecko | Prácticamente en vivo |
| Divisas | Yahoo Finance | Para pasar todo a EUR |

> **Implementado (Fase 3): solo Yahoo.** Todos los productos de Gerard tienen precio en Yahoo. Morningstar y CoinGecko se añadirán cuando haya un fondo o una cripto que Yahoo no cubra; el esquema ya los admite (`price_source`). Para una cripto, primero se prueba su símbolo de Yahoo en euros (por ejemplo, `BTC-EUR`) con «Comprobar precio».

- Se actualizan **al abrir la app** (si tienen más de 6 horas), **cada 15 minutos** mientras está abierta y con el botón **"↻ Actualizar precios"**.
- **El histórico** de precios se descarga y se guarda, para poder dibujar la evolución aunque el PC haya estado apagado.
- ⚠️ **Son fuentes gratuitas y no oficiales:** pueden fallar o cambiar. La app guarda el **último precio conocido**, muestra su fecha y **avisa** si está desactualizado.
- **Privacidad:** en las consultas solo viajan identificadores (ISIN o ticker), **nunca cantidades ni importes**.

### 7.4 Cómo entran los datos
1. **A mano (vía principal):** formulario "+ Añadir compra / venta" con fecha, cuenta, producto (buscador por ISIN, ticker o nombre), participaciones, importe total en euros y comisión. Se puede **duplicar una operación anterior** para repetir una compra habitual cambiando solo la fecha y las cifras.
2. **Plantilla de Excel/CSV** propia, sobre todo para cargar el historial de golpe: `fecha; identificador; nombre; tipo_producto; tipo_movimiento; unidades; importe; moneda; comision; nota`. Se importa en una cuenta concreta. El `identificador` (ISIN, símbolo de Yahoo o ticker) tiene que ser de un producto ya creado; `nombre`, `tipo_producto` y `nota` son de ayuda y no se guardan. Primero una **vista previa** (qué entra, qué está repetido, qué filas fallan) y luego **confirmar**: entra todo o nada. Importar dos veces el mismo archivo no duplica.
3. **Posición inicial:** si no se recuerda cada compra antigua, se puede apuntar **una sola operación por producto** con el total de participaciones y el total invertido (o el precio medio del broker) a una fecha. El valor actual y la plusvalía salen exactos; la TIR, aproximada.
4. ~~Importar desde RUMBO~~: descartado en la Fase 3 (Gerard no ha usado RUMBO).

### 7.5 Cálculos
- **Valor actual** = participaciones × último precio (en EUR).
- **Coste y ventas por FIFO** (se venden primero las participaciones más antiguas), como exige Hacienda.
- **Plusvalía latente** (de lo que aún se tiene) y **realizada** (de lo vendido).
- **TIR (XIRR):** rentabilidad anual que tiene en cuenta **cuándo** entró y salió cada euro.
- **Rentabilidad por año natural** y **peor caída** (máximo drawdown).
- **Comparativa con un indexado:** se repiten las mismas aportaciones y ventas, en las mismas fechas, en MSCI World (IWDA; se usa su cotización en euros de Xetra, `EUNL.DE`), S&P 500 (SXR8) y un monetario del euro (XEON), y se compara con el valor real. Las compras y ventas se repiten por el mismo importe en euros; dividendos y comisiones sueltas, no.
- **Comisiones anuales:** suma de valor × TER de cada producto.
- **Aportaciones** mes a mes, racha de meses aportando e **hitos** de patrimonio.
- Más adelante: **ganancias realizadas por año** para la declaración de la renta (solo informativo).

> **Aviso en la app:** Caudal muestra datos, **no da recomendaciones** de compra o venta ni es asesoramiento financiero. Los precios pueden diferir de los del broker.

---

## 8. Qué se guarda (modelo de datos)

### 8.1 Movimientos: lo que ve el usuario

| Cuenta | Concepto | Fecha | Importe | Categoría |
|---|---|---|---|---|
| Wise | Tienda Ejemplo CIUDAD | 25/09/2026 | −2,08 € | Supermercado *(auto)* |

**Negativo = gasto, positivo = ingreso.** El tipo no se guarda aparte.

### 8.2 Movimientos: lo que se guarda internamente (invisible)

| Dato interno | Para qué es imprescindible |
|---|---|
| **Usuario** (a través de la cuenta) | Separar los datos de cada usuario |
| **Estado de la categoría**: `auto` / `manual` / `revisar` | Saber qué hay que revisar |
| **Huella anti-duplicados** | Que importar dos veces lo mismo **no duplique** nada |
| **Marca de transferencia interna** | Que mover dinero entre cuentas propias (imagin → Wise, imagin → Trade Republic) **no cuente** como gasto + ingreso |

El saldo **se calcula**, no se guarda por movimiento. Se guarda un **saldo de referencia por cuenta** (último saldo del extracto o anotado a mano) para comprobar que cuadra.

### 8.3 Lo que NO se guarda nunca
- Nombre del titular, dígitos de la tarjeta, números de cuenta o IBAN.
- Columnas del fondo de Wise.
- **El archivo original del extracto:** se lee, se importa y se descarta.

> **Notas, etiquetas y «deshacer importación»** se añadieron en la Fase 5 (migraciones `0009` y `0010`). Hora y divisa original siguen **fuera**; se pueden añadir después sin perder datos (con una migración de Alembic).
> De cada importación se guardan las fechas de lo importado, cuántos movimientos entraron y el saldo de referencia de antes y después, **no el nombre del archivo** (el de Wise lleva el número del extracto).

### 8.4 Tablas (esquema orientativo)

```text
usuarios
  id, nombre_usuario (único), nombre_visible, color (avatar), hash_contraseña, es_admin,
  intentos_fallidos, bloqueado_hasta, creado_en

sesiones
  id, usuario_id → usuarios, hash_token (único, SHA-256), creada_en, ultimo_uso

cuentas
  id, usuario_id → usuarios, nombre ("imagin", "Trade Republic"...),
  tipo ("gasto" | "inversion" | "mixta"), formato_importacion,
  subtipo_liquidez ("efectivo" | "fondo_monetario"),
  saldo_referencia (NUMERIC), saldo_referencia_fecha

categorias
  id, usuario_id, nombre, tipo ("gasto" | "ingreso"), color, presupuesto_mensual (NUMERIC(12,2) > 0, opcional; solo categorías de gasto)

movimientos
  id, cuenta_id → cuentas, fecha, concepto, importe NUMERIC(12,2),
  categoria_id (nullable), estado_categoria ("auto" | "manual" | "revisar"),
  es_transferencia_interna (bool), huella, UNIQUE (cuenta_id, huella),
  nota (texto, opcional), etiquetas (lista de textos, índice GIN), importacion_id → importaciones (Fase 5)

importaciones          (Fase 5: para deshacer una importación entera)
  id, cuenta_id → cuentas, creada_en, primera_fecha, ultima_fecha, nuevos,
  saldo_anterior, saldo_anterior_fecha, saldo_puesto, saldo_puesto_fecha

reglas
  id, usuario_id, texto_contiene, categoria_id, prioridad, creada_por ("sistema" | "usuario")

formatos_importacion   (asistente genérico)
  id, usuario_id, nombre, filas_a_saltar, col_fecha, formato_fecha,
  col_importe | col_cargo + col_abono, col_concepto, separador_decimal

-- Inversiones (Fase 3) --
productos
  id, usuario_id, nombre, isin, ticker, tipo ("etf" | "accion" | "fondo" | "cripto" | "pension" | "materia_prima" | "otro"),
  divisa, fuente_precio ("yahoo" | "morningstar" | "coingecko" | "manual"), id_fuente, ter (NUMERIC, nullable),
  largo_plazo (bool)

operaciones_inversion
  id, cuenta_id → cuentas, producto_id → productos, fecha,
  tipo ("compra" | "venta" | "dividendo" | "comision"),
  participaciones NUMERIC(18,8), importe_eur NUMERIC(12,2), comision_eur NUMERIC(12,2) (nullable),
  huella, UNIQUE (cuenta_id, huella)

precios
  producto_id → productos, fecha, precio NUMERIC(18,6), divisa, fuente, descargado_en, PRIMARY KEY (producto_id, fecha)

tipos_cambio            (datos públicos de mercado: no van por usuario)
  divisa, fecha, tipo (1 unidad = tipo EUR), fuente, descargado_en, PRIMARY KEY (divisa, fecha)

valores_manuales        (plan de pensiones, depósitos…)
  id, producto_id, fecha, valor_eur, aportado_eur (nullable)

objetivos
  id, usuario_id (único: un objetivo por usuario), importe_meta NUMERIC(12,2) > 0, nombre, actualizado_en

registro_backups
  id, fecha_hora, destino ("pendrive" | "nube"), resultado ("ok" | "error"), mensaje
```

- Dinero en **`NUMERIC`**, nunca `float`. En Python, **`Decimal`**.
- **Nombres en el código:** las tablas y campos se escriben en **inglés** en el código y la base de datos (`users`, `accounts`, `transactions`…). La equivalencia con los nombres en castellano de este documento está en `CLAUDE.md` (sección "Convenciones").
- Esquema gestionado con **Alembic** (migraciones).

---

## 9. Lógica automática

### 9.1 Gasto o ingreso
`importe < 0` → gasto; `importe > 0` → ingreso. Los totales **excluyen** las transferencias internas.

Una **devolución** (+) cuenta como ingreso aunque tenga una categoría de gasto: así el gasto por categoría suma exactamente el gasto del mes (decisión de la Fase 1c).

### 9.2 Huella anti-duplicados

| Origen | Huella |
|---|---|
| Wise | `sha256(cuenta | Documento de identidad)` (el ID es único; se pasa por SHA-256 para que la huella mida siempre 64 caracteres) |
| imagin | `sha256(cuenta | fecha | importe | concepto normalizado | saldo del extracto)` |
| Genérico | `sha256(cuenta | fecha | importe | concepto normalizado | nº de aparición en el archivo)` |
| Plantilla de inversiones | `sha256(cuenta | fecha | producto | tipo | participaciones | importe)` (las operaciones a mano no la necesitan) |

En imagin, el **saldo** hace que dos compras idénticas el mismo día no se tomen por duplicados. Al importar se informa: *"142 leídos · 120 nuevos · 22 ya existían"*.

### 9.3 Transferencias internas
Dentro del **mismo usuario**, se emparejan dos movimientos de **cuentas distintas** con **importes opuestos** y **≤ 3 días** de diferencia, **siempre que algo confirme que es una transferencia**:
- la **pista del extracto**: en Wise, el ingreso lleva `Referencia del pago` con `imaginBank`, y la otra pata está en una cuenta imagin; o
- un **concepto de transferencia** en alguna de las dos patas (contiene `TRANSFER`, `ENVIAMENT` o `TRASPAS`, sin mayúsculas ni acentos: `enviament de dine`, `TRANSFER IMMEDIATA`, `Traspaso…`).

Sin esa confirmación **no** se emparejan (decisión de la Fase 1b): un pago con tarjeta de −12,40 y una devolución de +12,40 en otra cuenta no son una transferencia, y marcarlos escondería un gasto de verdad. Es mejor que alguna transferencia quede sin marcar y el usuario la marque a mano.

- Si hay varias candidatas, gana la confirmada por la pista, después la que tiene concepto de transferencia y después la más cercana en fecha. Cada movimiento se empareja una sola vez.
- Solo se busca pareja a lo **recién importado o apuntado a mano**. Así, si el usuario desmarca una pareja, no se vuelve a marcar sola en la siguiente importación.
- Las dos patas quedan como **internas** y, si estaban `revisar`, pasan a `auto` sin categoría (no son gasto ni ingreso). Si una ya tenía categoría puesta a mano, se respeta.
- También son internas: las **conversiones de divisa** de Wise (filas con `Cambiar desde` / `Cambiar a`), aunque no tengan pareja, y el dinero que se pasa a un broker. En Trade Republic el ingreso se apunta a mano y se empareja igual con la salida de imagin.

### 9.4 Categorización
1. **Reglas** "si el concepto contiene la **palabra entera** X → categoría Y", comparando en mayúsculas, sin acentos y con un solo espacio. `BAR` encaja con «BAR PEPE» o «CAFE-BAR», pero no con «BARCELONA» ni «EMBARQUE»: un borde es cualquier carácter que no sea letra o número, o el principio o el final del concepto (decisión de la Fase 1c).
   - **Orden:** prioridad (el número más bajo primero), después el texto más largo y después la regla más antigua. Prioridades: **10** las de Bizum y las que dejan por revisar, **50** las creadas por el usuario y **100** las iniciales.
   - Una regla **sin categoría** deja el movimiento **por revisar** y corta la búsqueda.
   - **Bizum (decisión de Gerard, R.6b, 2026-12-02):** `BIZUM ENVIAT` → **Bizum enviado** (gasto) y `BIZUM REBUT` → **Bizum recibido** (ingreso), con prioridad 10: «BIZUM ENVIAT BAR PEPE» es un Bizum, no Comida fuera. Hasta la R.6b se dejaban por revisar. Si un Bizum es otra cosa (una cena, el alquiler), se le cambia la categoría a mano, solo a ese.
   - Las reglas solo tocan lo que está **por revisar**. Nunca cambian una categoría puesta a mano ni las transferencias internas.
2. Si ninguna encaja → **`revisar`**.
3. **Aprende de las correcciones:** al poner una categoría a mano, la app ofrece *"¿Aplicar siempre a 'BON AREA'?"* con el texto del concepto (sin las palabras con números), que se puede editar. Si se acepta, crea la regla (o sustituye la que tenga el mismo texto) y la reaplica a los pendientes. Con los Bizum no se ofrece: la regla se llevaría todos los Bizum a esa categoría.
4. **Ajustes → Categorías y reglas:** se pueden crear, renombrar, recolorear y borrar categorías, y editar, crear y borrar reglas. Borrar una categoría borra sus reglas y devuelve sus movimientos a «por revisar» (y se les pasan las demás reglas). «Reaplicar a todo» vuelve a pasar las reglas por lo automático y lo pendiente.

**Categorías iniciales (editables):**
- **Gastos:** Supermercado, Comida fuera, Ocio y salidas, Transporte, Vivienda, Suministros, Suscripciones, Compras online, Ropa, Salud, Educación / Material uni, Regalos, Bizum enviado, Otros.
- **Ingresos:** Nómina, Bizum recibido, Transferencias recibidas, Intereses, Otros ingresos.

**Reglas iniciales:** `BON AREA`, `MERCADONA`, `CONSUM` → Supermercado · `MC DONALDS`, `BAR` → Comida fuera · `AMAZON`, `WWW.AMAZ` → Compras online · `REPSOL`, `RENFE` → Transporte · `SPOTIFY`, `NETFLIX` → Suscripciones · `BIZUM ENVIAT` → Bizum enviado · `BIZUM REBUT` → Bizum recibido (imagin, en catalán).

Las categorías y reglas iniciales se crean para cada usuario al crearlo (asistente de primer arranque). Los usuarios que ya existían antes de la Fase 1c las recibieron con la migración `0002`; la migración `0012` (R.6b) da categoría a las dos reglas de Bizum de los usuarios que ya existían y categoriza sus Bizum por revisar.

### 9.5 Presupuestos, avisos, recurrentes y objetivo (Fase 2)
Todo se **calcula al pedirlo** (no hay tablas de avisos ni de recurrentes) y excluye las transferencias internas.
- **Presupuesto:** fijo por categoría de gasto. Estado según lo gastado en el mes: **OK** (< 90 %), **Al límite** (90 % a 100 %), **Superado** (> 100 %). Una categoría de ingreso no tiene presupuesto.
- **Pagos recurrentes:** se agrupan por concepto normalizado (mayúsculas, sin acentos, sin palabras con números). Importe dentro de ±10 % de la mediana y un pago por día. **Mensual:** al menos 3 pagos con huecos de 25 a 35 días y el último hace ≤ 62 días. **Anual:** al menos 2 pagos con huecos de 350 a 380 días y el último hace ≤ 400 días. Se excluyen los Bizum (palabra entera BIZUM en el concepto) y los conceptos con una regla sin categoría. Se dan el total al mes (los anuales, entre 12), el próximo pago y si es **nuevo** en el mes elegido.
- **Avisos** (por este orden): presupuesto superado · gasto alto (categoría con más de 1,5× la media de los hasta 3 meses anteriores con datos y al menos 30 € más; no se repite si ya superó su presupuesto) · cambio del gasto frente al mes anterior · recurrente nuevo · total de recurrentes.
- **Objetivo de patrimonio:** uno por usuario. Porcentaje redondeado hacia abajo (mínimo 0), lo que falta (mínimo 0) e hitos de 1.000, 2.500, 5.000, 10.000, 25.000, 50.000, 100.000, 250.000, 500.000 y 1.000.000 €; se enseñan los 3 siguientes.
- **Selector de mes:** `?mes=AAAA-MM` en la URL. Sin él, el mes del último movimiento.

---

## 10. Arquitectura y stack

```text
 Navegador (PC / Mac / móvil, en casa o fuera, con Tailscale)
            │  http://caudal:8080   (torre con Debian, desde la Fase R)
            ▼
 ┌─────────────────────────────┐        ┌──────────────────────┐
 │ app (contenedor Docker)     │        │ db (contenedor)      │
 │ FastAPI: API REST + sirve   │──SQL──▶│ PostgreSQL 16        │
 │ el frontend React compilado │        │ volumen: pgdata      │
 │ + tareas: backups, precios  │        └──────────────────────┘
 └─────────────────────────────┘
      │ backups cifrados            │ precios (solo ISIN/ticker)
      ▼                             ▼
  pendrive + Google Drive     Yahoo / Morningstar / CoinGecko
```

| Capa | Tecnología |
|---|---|
| Base de datos | PostgreSQL 16 |
| Backend | Python 3.12, FastAPI, SQLAlchemy 2, Alembic, Pydantic. Tareas periódicas: hilos de la app para los backups (Fase 1d) y los precios (Fase 3), sin APScheduler |
| Lectura de extractos | openpyxl (`.xlsx`). Sin pandas ni xlrd (Fase 1b) |
| Contraseñas | argon2-cffi |
| Precios | `urllib` de la biblioteca estándar, con caché, tiempo de espera y reintentos (`httpx` solo está en la imagen de desarrollo) |
| Cálculos financieros | `Decimal`; XIRR implementado y testeado (o `pyxirr`) |
| Cifrado de backups | `cryptography` (AES-256-GCM, clave derivada con scrypt) |
| Frontend | React + Vite + TypeScript. Gráficos con CSS (barras y `conic-gradient`), como la maqueta; Recharts solo si hace falta en la Fase 3 |
| Orquestación | Docker Compose (`app` + `db`) |

**Estructura de carpetas prevista:**

```text
caudal/
├── README.md                   ← presentación del proyecto
├── CLAUDE.md                   ← cómo trabaja Claude, fase a fase
├── CHANGELOG.md
├── INSTRUCCIONES_PROYECTO_CLAUDE.md
├── docs/DISENO.md              ← este documento
├── docs/capturas/
├── docs/fases/                 ← FASE_0.md, FASE_1a.md…: qué se hizo en cada fase, cómo y apuntes
├── maqueta/caudal-maqueta.html
├── docker-compose.yml
├── docker-compose.server.yml    ← solo en la torre (Fase R, R.7): restart: unless-stopped
├── .env.example                ← el .env real NUNCA se sube a git
├── .gitignore
├── backend/
│   ├── Dockerfile
│   ├── pyproject.toml
│   ├── alembic/
│   └── app/
│       ├── main.py
│       ├── auth/               ← login, sesiones, usuarios
│       ├── importers/          ← imagin.py, wise.py, caixabank.py, sabadell.py, generico.py, plantilla_inversiones.py
│       ├── categories/         ← categorías y reglas iniciales, motor de reglas
│       ├── dashboard/          ← totales de Patrimonio y Movimientos
│       ├── transfers/
│       ├── investments/        ← productos, operaciones, FIFO, XIRR, comparativa
│       ├── prices/             ← yahoo.py, service.py, auto.py (Morningstar y CoinGecko, cuando hagan falta)
│       ├── backup/
│       ├── sync/               ← sincronización entre el Mac y el PC (Fase R)
│       └── api/
├── backend/tests/              ← pytest, con una BD aparte (caudal_test)
├── frontend/src/               ← login, Patrimonio, Movimientos, Inversiones, Ajustes
├── scripts/
│   ├── windows/  Caudal.bat, Cerrar Caudal.bat, Restaurar backup.bat, Restablecer contraseña.bat (+ un .ps1 cada uno)
│   ├── mac/      Caudal.command, Cerrar Caudal.command, Restaurar backup.command, Restablecer contraseña.command
│   └── linux/    actualizar.sh, restaurar.sh, restablecer.sh, estado.sh (la torre, por SSH; Fase R, R.7)
└── samples/                    ← ejemplos con DATOS INVENTADOS
```

**Configuración (`.env`, orientativo):**

```dotenv
APP_PORT=8080
POSTGRES_USER=caudal
POSTGRES_PASSWORD=<generada en la instalación>
POSTGRES_DB=caudal
SESSION_TIMEOUT_MIN=30
LOGIN_MAX_ATTEMPTS=5
LOGIN_LOCKOUT_MIN=5

PRICE_REFRESH_MIN=15
PRICE_MAX_AGE_HOURS=6
PRICE_AUTO=true              # false: sin refresco automático (los tests lo apagan)

BACKUP_PASSWORD=<la eliges tú y la apuntas en papel>
BACKUP_INTERVAL_MIN=60
BACKUP_KEEP=30
BACKUP_MAX_AGE_DAYS=7
USB_LABEL=Gerard

# Qué equipo es (Fase R): mac, pc o torre. Va en el candado y en «Última copia: …».
# En la torre, además: COMPOSE_FILE=docker-compose.yml:docker-compose.server.yml,
# USB_BACKUP_DIR=/mnt/caudal-usb/CaudalBackups y CLOUD_DIR=/srv/caudal/nube (ver .env.example).
DEVICE_NAME=mac

# Carpeta de backups en la nube (Google Drive, modo «Replicar archivos»). Siempre entre comillas.
# Mac:     CLOUD_DIR="/Users/gerard/Library/CloudStorage/GoogleDrive-<correo>/Mi unidad/CaudalBackups"
# Windows: la ruta de «Mi unidad» que indica Google Drive en el PC, más \CaudalBackups
# En el Mac de DESARROLLO, una carpeta aparte (nunca la real: se mezclarían y la rotación borraría copias buenas):
# CLOUD_DIR="/Users/gerard/Library/CloudStorage/GoogleDrive-<correo>/Mi unidad/CaudalBackupsDev"
CLOUD_DIR=""
```

El `.env` es **distinto en cada ordenador** y no se sube a Git. No hay `SESSION_SECRET`: las sesiones se guardan en la base de datos (sección 4). El destino en la nube es una carpeta de **Google Drive** (Fase R). En el código se llama `cloud` (`CLOUD_DIR`, `/backups/cloud`, `backup_log.destination = 'cloud'`) para no depender del proveedor; la etiqueta visible es «Google Drive».

**Decisiones de implementación (Fase 1a):**
- **Migraciones automáticas:** la app ejecuta `alembic upgrade head` al arrancar, así que nadie tiene que acordarse de migrar.
- **Imagen en tres etapas:** Node compila el frontend, Python lo sirve junto a la API y una etapa `dev` añade pytest y ruff. Node no queda en la imagen final.
- **Dependencias fijadas** con `uv.lock` (Python) y `package-lock.json` (frontend). Versiones de partida: Python 3.12, FastAPI 0.143, SQLAlchemy 2.1, Alembic 1.20, PostgreSQL 16, Node 24 LTS, React 19.3, React Router 8.4, Vite 8.3 y **TypeScript 6.0.3** (la 7 todavía no es compatible con `typescript-eslint`).
- **Desarrollo:** servicios `tests` (pytest y ruff), `web` (lint y build del frontend) y `vite` (frontend en vivo en `localhost:5173`), en el perfil `dev` de Docker Compose. No hace falta instalar Python ni Node en los equipos.
- **Finales de línea:** `.gitattributes` con `* text=auto eol=lf` (todo `LF` salvo `.bat` y `.cmd`).

**Decisiones de implementación (Fase 1b):**
- **Solo openpyxl, sin pandas ni xlrd:** hace falta ver cada celda tal cual (texto o fecha de Excel) y no pasar nunca por `float`; pandas convierte los tipos por su cuenta. Ningún banco da `.xls`.
- **Importes de Excel a `Decimal`** con `Decimal(str(valor))`: la representación más corta del `float` es exacta para importes de dos decimales. Si trae más decimales, la fila va a errores.
- **Subida de archivos** con `python-multipart`, máximo **5 MB** por archivo (un año de extracto ocupa unos cientos de KB).
- **Saldo de referencia:** al importar pasa a ser el último saldo del extracto, salvo que el extracto sea más antiguo que el que ya tiene la cuenta.
- **Alta manual** (`POST /api/transactions`) adelantada a la 1b: la necesita la pantalla Importar para apuntar las filas que no se pueden leer.
- **Pantalla Importar** en `/importar` (en la barra lateral, *Movimientos*); en la 1c pasa a ser parte de la pestaña Movimientos. Mientras no haya *Ajustes → Cuentas*, permite crear la cuenta de imagin o Wise desde la misma pantalla.

**Decisiones de implementación (Fase 1c):**
- **Reglas por palabra entera**, con prioridades y reglas sin categoría para Bizum (sección 9.4). Migración `0002`: `rules.category_id` pasa a ser opcional y crea la semilla de los usuarios que ya existían.
- **Saldo de una cuenta a una fecha D** (se calcula, no se guarda): `saldo de referencia + S(D) − S(fecha de referencia)`, donde `S(x)` es la suma de sus movimientos hasta `x`. Funciona hacia delante y hacia atrás. Una cuenta sin saldo de referencia (a mano) suma todos sus movimientos. Antes del primer extracto, la evolución enseña el saldo con el que empezaba ese extracto.
- **Mes de los paneles:** el del último movimiento del usuario (si importas septiembre en octubre, ves septiembre). El selector de mes (`?mes=AAAA-MM`) se añadió en la Fase 2.
- **Devoluciones como ingreso** (sección 9.1).
- **Gráficos en CSS**, como la maqueta, sin Recharts: son barras y donuts sencillos y así no se añade ninguna dependencia.
- **Rutas del frontend:** `/patrimonio`, `/movimientos`, `/movimientos/importar`, `/movimientos/revisar`, `/inversiones` y `/ajustes`. `/panel` e `/importar` redirigen a las nuevas.
- **API:** `POST /api/rules` crea la regla o sustituye la que tenga el mismo texto; `POST /api/rules/apply?include_auto=true` reaplica también lo automático; `GET /api/transactions` devuelve `{items, total}` con `limit` (máx. 1000) y `offset`.
- **Ajustes → Categorías y reglas** se adelanta de la Fase 4 a la 1c: sin ella, una regla mal creada solo se podría arreglar desde `/api/docs`.
- **Editar un movimiento importado** conserva su huella: reimportar el mismo extracto no lo duplica ni deshace la edición. **Borrarlo** sí hace que vuelva a entrar si se reimporta ese extracto.
- **El buscador de movimientos** no ignora los acentos («àrea» no encuentra «AREA»); haría falta la extensión `unaccent` de PostgreSQL.

**Decisiones de implementación (Fase 1d):**
- **Formato del archivo de backup** (`.dump.enc`): cabecera de 40 bytes (`CAUDALBK`, versión, parámetros de scrypt N = 2^17, r = 8, p = 1, sal de 16 bytes y nonce de 12) + datos cifrados con AES-256-GCM. La cabecera va como datos asociados: cambiar un solo byte hace fallar el descifrado. Al leer, se rechazan parámetros de scrypt abusivos.
- **Cliente de PostgreSQL 16** en la imagen, del repositorio oficial PGDG: el `pg_dump` de Debian es de otra versión.
- **Marcador `.caudal-backups`:** la app solo escribe en una carpeta que lo tenga. Lo crean los scripts de arranque. Así, sin pendrive (o desconectado con la app abierta) sale «Pendrive ✗» en lugar de escribir en una carpeta vacía que monta Docker.
- **Destinos montados** en `/backups/usb` y `/backups/cloud` (hasta la Fase R, `/backups/onedrive`). `USB_BACKUP_DIR` no va en el `.env`: lo pone el script si encuentra el pendrive. Si no existe la carpeta de la nube, el script no deja que Docker la cree.
- **Escritura atómica** (archivo temporal + renombrar) y **bloqueo de PostgreSQL** (`pg_try_advisory_lock`) para que no haya dos copias a la vez, aunque una la lance la app y otra el script.
- **«Si hubo cambios»** se mira con los contadores de `pg_stat_user_tables` (sin `sessions` ni `backup_log`). PostgreSQL los publica con hasta unos segundos de retraso: como mucho sale una copia de más, nunca una de menos.
- **Sin APScheduler:** un hilo de la app hace la copia de arranque y la periódica. Tras importar, la copia va en segundo plano después de responder.
- **API:** `GET /api/backups/status` y `POST /api/backups/run`. Los backups son de la BD entera: cualquier usuario con sesión ve el mismo estado y puede pedir una copia (no expone datos de nadie). El pendrive sale ✓ solo si **está ahora** y su último backup salió bien.
- **Restaurar:** primero se descifra y se comprueba (`pg_restore --list`), después se hace una copia de lo actual y solo entonces se borra la base y se restaura en una sola transacción.
- **Restablecer contraseña** desde la terminal (`python -m app.auth.reset`): también desbloquea y cierra las sesiones de ese usuario.
- **Scripts de Windows:** cada `.bat` llama a un `.ps1` (UTF-8 con BOM, para PowerShell 5.1) con la lógica. El pendrive se busca con `Win32_LogicalDisk` por su nombre; si hay dos unidades con el mismo nombre, no se usa ninguna.

**Decisiones de implementación (Fase 5, parte adelantada):**
- **Etiquetas como lista en el propio movimiento** (`transactions.tags`, `ARRAY` de PostgreSQL con índice GIN) en lugar de dos tablas: basta para etiquetar, filtrar y contar. Hasta 10 por movimiento y 30 caracteres; se quitan repetidas sin mirar mayúsculas y se reutiliza la forma en que el usuario ya escribió la etiqueta. Nota de hasta 500 caracteres; el buscador también mira en ella.
- **Deshacer importación:** borra los movimientos de esa importación (también los editados después). El saldo de referencia vuelve al de antes salvo que se haya cambiado después. La otra pata de una transferencia interna se desmarca y vuelve a pasar por las reglas, salvo que sea ambiguo (podría ser pareja de otro movimiento que se queda). Las importaciones del historial de inversiones no se deshacen (podrían dejar ventas sin compras).
- **Exportar a Excel** con openpyxl (sin dependencias nuevas), con los mismos filtros que la lista y una hoja «Resumen» con los totales sin internas. **Todos los textos se guardan como texto**: openpyxl toma por fórmula lo que empieza por «=». **PDF** con la impresión del navegador (`@media print`), sin generar PDF en el servidor.
- **Tema oscuro** con variables CSS: automático según el sistema o elegido en Ajustes → Apariencia; se guarda en el navegador (no es un dato de la app). Al imprimir, siempre claro.
- **«Solo largo plazo»** filtra en la raíz de la cartera (`build`), así que valor, TIR, aportaciones y comparativa salen coherentes. `?long_term=true` en la API y `?largo=1` en la URL.

**Decisiones de implementación (Fase R: servidor en casa, R.7, desde el 2026-12-02):**
- **Una sola instancia real**, en una torre vieja de casa (i3-4170, 8 GB, SSD) con **Debian 13 sin escritorio**, conectada por cable. Docker Engine nativo; `docker-compose.server.yml` añade `restart: unless-stopped`, y el `.env` de la torre lo carga con `COMPOSE_FILE=docker-compose.yml:docker-compose.server.yml`. El Mac y el PC no lo cargan y siguen igual. En la BIOS, «Restore after AC Power Loss» = Power On: tras un corte de luz, la torre y la app arrancan solas.
- **Acceso por Tailscale** (WireGuard): solo los dispositivos de la cuenta de Gerard ven la torre (`caudal`, MagicDNS). No se abre ningún puerto en el router: la regla «nunca exponer la app a internet» se mantiene. La clave de la torre en Tailscale no caduca («Disable key expiry»).
- **SSH solo con clave** (`PasswordAuthentication no`). El repositorio se clona con una **deploy key de solo lectura**.
- **Pendrive** `CAUDAL` (exFAT, para poder leerlo en Windows y macOS si la torre muere), montado por `/etc/fstab` con `LABEL=CAUDAL`, `nofail`, `uid=10001` (el usuario de la app en el contenedor) y `x-systemd.before=docker.service`. Su carpeta va en `USB_BACKUP_DIR` del `.env`, porque en la torre no hay script de arranque que lo busque.
- **Google Drive con rclone:** la app escribe en `/srv/caudal/nube` (`CLOUD_DIR`) y el temporizador de systemd `caudal-nube` hace `rclone copy` a `gdrive:CaudalServidor` cada 15 minutos. Permiso `drive.file` (rclone solo ve lo que sube él), configurado como root, y **nunca borra** en Drive. La app no sabe si la subida falla, así que lo enseña `scripts/linux/estado.sh`.
- **Scripts de la torre** (`scripts/linux/`, por SSH): `actualizar.sh` (backup → `git pull --ff-only` → build → arranca → comprueba), `restaurar.sh`, `restablecer.sh` y `estado.sh`. Actualizar es siempre a propósito: un `git push` no cambia la torre.
- **Restaurar sobre una base vacía** (servidor recién montado): no se hace copia previa, porque sin tablas fallaría al apuntarse en `backup_log` y no hay nada que guardar (`database_is_empty`, con test).
- **La sincronización de abajo deja de usarse** con los datos reales. El código y sus tests se quedan, por si algún día vuelve a haber dos instancias reales. En la torre, `DEVICE_NAME=torre` y no hay candado: «Última copia» no sale en «¿Quién entra?».
- Detalle, comandos y apuntes: `docs/fases/FASE_R.md`, secciones 10 y 11.

**Decisiones de implementación (Fase R: sincronización entre el Mac y el PC, del 2026-11-05 al 2026-12-01):**
- **Versiones con identificador:** cada base guarda su versión en `sync_state` (una fila: número, identificador único, `lineage` con los identificadores de las versiones de las que viene, `session_open` y equipo). La fila viaja dentro de los backups, así que al restaurar la copia del otro equipo se sabe de qué versión vienen los datos.
- **Candado** `caudal-sync.json` en la carpeta de Google Drive: estado (`open` / `closed`), equipo, versión, `lineage`, migración de Alembic del código que lo escribió, hora y la copia de esa versión (nombre, tamaño y SHA-256). Se escribe de golpe (temporal + renombrar) y se valida al leerlo: lo puede haber escrito el otro equipo.
- **Al abrir** (`python -m app.sync open`, antes de arrancar la app): misma versión → se abre; la del candado contiene la de aquí y aquí no quedó ninguna sesión sin cerrar → **se restaura sola**; si no → **conflicto**: 1 = la del otro equipo, 2 = la de este, y las dos se copian a `conflictos/` como `<equipo>-v<N>_caudal_….dump.enc` (la rotación no las toca y «Restaurar backup» las lista). Copia de un código más nuevo → pide `git pull`. Abierto en el otro equipo → no arranca salvo confirmarlo, y entonces se queda el candado. Si la copia aún no ha bajado, espera hasta 5 minutos comprobando tamaño y SHA-256.
- **«Cambios sin copia»** quiere decir que la sesión no se cerró con «Cerrar Caudal» (`session_open`), no un recuento de filas: si se añadiera una tabla y se olvidara contarla, se perderían datos sin avisar. Ante la duda, pregunta. También lo marcan «Restablecer contraseña» y «Restaurar backup».
- **Al cerrar** (`python -m app.sync close`): versión nueva → backup → candado «cerrado». Si la copia no llega a Google Drive, el candado no se toca. Si el candado dice que el otro equipo lo abrió a la fuerza, tampoco: la próxima vez se pregunta con qué versión seguir.
- **Restaurar a mano** (`python -m app.sync adopt`, lo llama «Restaurar backup»): lo restaurado recibe una versión nueva que contiene las del candado; si no, al abrir se cambiaría sola por la última.
- **Scripts:** «Caudal» reconstruye la imagen (`docker compose build --quiet app`; con caché tarda segundos) para que después de un `git pull` no arranque con el código viejo, y luego hace `app.sync open` y `up -d`. «Cerrar Caudal» usa `app.sync close`.
- **«Última copia: equipo, fecha y hora»** en «¿Quién entra?», con `GET /api/sync/status` (sin sesión: solo equipo, versión y hora). Es lo que permite notar el riesgo aceptado de la sección 15.
- **Pendrive en Windows** (pendiente 12): Docker Desktop no ve las unidades extraíbles, así que no se monta. La app escribe las copias del pendrive en `backups\pendrive` (en `C:`) y los scripts las llevan al pendrive (al abrir y al cerrar, dejando las `BACKUP_KEEP` más recientes) y las traen antes de restaurar. «Pendrive ✓» solo sale si el pendrive estaba conectado al abrir.
- **Carpeta del pendrive por instancia:** `USB_FOLDER` (`CaudalBackups` en la real, `CaudalBackupsDev` en desarrollo), para que la rotación no mezcle copias de prueba con las reales.

---

## 11. Arranque y parada (Docker solo cuando quieras)

> **Desde el 2026-12-02 (Fase R, R.7)**, la instancia real está en la torre y **no se abre ni se cierra**: está siempre en marcha y arranca sola con la torre. Se usa en `http://caudal:8080` (Tailscale) y se administra por SSH con `scripts/linux/` (sección 10, «servidor en casa»). Lo de esta sección sigue valiendo para las instancias de **desarrollo** del Mac y del PC.

**Requisito:** en Docker Desktop, desactivar *Settings → General → "Start Docker Desktop when you sign in"*. Así, al encender el PC para jugar, no se carga nada.

Los accesos directos están en `scripts/windows/` (`.bat`, que llaman a un `.ps1`) y en `scripts/mac/` (`.command`).

### Acceso directo "Caudal" (doble clic)
1. Abre Docker Desktop si no está abierto y **espera** a que esté listo.
2. **Busca el pendrive por su nombre de volumen** (`USB_LABEL`), no por su letra, y prepara en él la carpeta `USB_FOLDER` con su marcador. En Windows, además, le lleva las copias que se hicieron con el pendrive desconectado (Fase R, sección 10). Si no lo encuentra, sigue igualmente y el panel avisa.
3. Reconstruye la imagen si el código ha cambiado (`docker compose build --quiet app`; con caché tarda segundos).
4. **Trae la última versión del otro equipo** de Google Drive (`python -m app.sync open`, Fase R). Si está abierta en el otro equipo, si hay conflicto o si hace falta `git pull`, se para y lo explica.
5. `docker compose up -d`.
6. Cuando la app responde, **abre el navegador** en `http://localhost:8080`.

### Acceso directo "Cerrar Caudal" (doble clic)
1. **Backup final con versión nueva** y candado «cerrado en este equipo» (`python -m app.sync close`). Si hay otra copia en marcha, espera hasta un minuto. Si falla, pregunta antes de cerrar. En Windows, después lleva la copia al pendrive.
2. `docker compose down` (los datos se conservan en el volumen).
3. Opcional: cierra Docker Desktop para liberar memoria. **Siempre en este orden**: si Docker Desktop se cierra con la app abierta, un contenedor puede quedar dañado (se arregla con `docker compose down`, sin `-v`).

### Otros accesos directos
- **"Restaurar backup":** sección 12.
- **"Restablecer contraseña":** cambia la contraseña de un usuario, lo desbloquea y cierra sus sesiones.

### Desde otros dispositivos
Desde la R.7, `http://caudal:8080` en cualquier dispositivo con Tailscale, en casa o fuera. **Nunca** abrir puertos en el router.

---

## 12. Copias de seguridad (pendrive + Google Drive)

### Cuándo (automático)

| Momento | Motivo |
|---|---|
| **Después de cada importación** (extractos o inversiones) | Es cuando más datos cambian |
| **Cada 60 min** mientras la app está abierta, solo si hubo cambios | Cubre ediciones y movimientos manuales |
| **Al cerrar** con "Cerrar Caudal" | Copia final |
| **Al arrancar**, si la última copia tiene más de 7 días | Red de seguridad por si se apagó el PC sin cerrar la app |

> **¿Por qué no "en tiempo real"?** Los datos solo cambian con la app abierta, y con estos cuatro momentos como mucho se perderían minutos de trabajo. Un backup continuo complicaría el sistema sin aportar nada.

### Dónde
**En la torre (instancia real, desde la R.7):**
1. **Pendrive** `CAUDAL` (exFAT), siempre conectado a la torre y montado por `/etc/fstab` en `/mnt/caudal-usb` → carpeta `CaudalBackups/`.
2. **Google Drive:** la app escribe en `/srv/caudal/nube` y rclone lo copia cada 15 minutos a la carpeta `CaudalServidor` de la cuenta de Caudal (sección 10). La app de Drive del Mac y del PC la baja sola, así que hay más copias sin hacer nada.

**En el Mac y el PC (desarrollo y, hasta la R.7, la instancia real):**
1. **Pendrive** (siempre conectado, 250 GB), detectado por **nombre de volumen** (`USB_LABEL`, ahora `Gerard`) → carpeta `CaudalBackups/` (`CaudalBackupsDev` en desarrollo). El pendrive puede tener más archivos: Caudal solo escribe en esa carpeta.
2. **Google Drive** (cuenta de Google solo para Caudal, modo «Replicar archivos») → carpeta `Mi unidad/CaudalBackups/`, la misma en el Mac y en el PC. Hasta la Fase R era OneDrive de la UdL.

Si un destino falla, se escribe igualmente en el otro y el panel lo indica.

### Cómo
- `pg_dump` (formato custom) → **AES-256-GCM** con clave derivada de `BACKUP_PASSWORD` por **scrypt** → `caudal_AAAA-MM-DD_HHMM.dump.enc`. Formato en la sección 10 (decisiones de la Fase 1d).
- **Rotación:** las **30 últimas** por destino. Solo se tocan los archivos con ese nombre; el resto del pendrive no.
- **Registro:** cada intento, por destino, en `backup_log`.
- **Indicador:** `Último backup: hoy 18:42 · Pendrive ✓ · Google Drive ✓` en la cabecera, y **Ajustes → Copias de seguridad** con «Hacer copia ahora». En rojo si falta la contraseña, si la última copia tiene más de 7 días o si un destino tiene ✗.

### Contraseña de backup
- **Distinta** de las de inicio de sesión.
- Está en el `.env` para que los backups sean automáticos. Protege las copias del pendrive y de Google Drive, pero no a quien tenga acceso al propio PC.
- **Apuntarla en papel en un sitio seguro.** Si se pierde, las copias no se pueden abrir.

### Restaurar
Script **"Restaurar backup"**: enseña una lista numerada con las copias del pendrive y de Google Drive, se elige una, se escribe la contraseña (Enter = la del `.env`) y se confirma escribiendo `RESTAURAR`. Antes de tocar nada descifra y comprueba el archivo; después hace una copia de lo actual, borra la base y hace `pg_restore` en una sola transacción. Lo restaurado recibe una versión nueva para la sincronización (Fase R). Probado en la Fase 1d con datos inventados y OneDrive, en la Fase R (R.3) desde Google Drive y desde el pendrive real en el PC, y en la torre (R.7) desde su pendrive y desde Google Drive (bajando la copia con rclone). En la torre, el script es `bash scripts/linux/restaurar.sh`. Sobre una base vacía no hace copia previa.

### Avisos
- **Google Drive:** cuenta de Google solo para Caudal, con verificación en dos pasos. Sustituye a OneDrive de la UdL, que se desactivará al acabar la carrera. Al ir cifrados, Google no puede leer los backups.
- **Pendrive:** es fiable, pero falla más que un disco. Por eso hay dos destinos.

---

## 13. Seguridad y privacidad

**Reglas obligatorias:**
1. **Nunca subir datos reales a git ni pegarlos en conversaciones.** Ejemplos siempre inventados.
2. `.gitignore` excluye `.env`, `pgdata/`, `backups/`, `*.dump`, `*.enc`, y `*.xlsx` / `*.xls` / `*.csv` **excepto** los de `samples/`.
3. **Solo red local y Tailscale.** Nada de abrir puertos ni publicar la app. Desde la R.7 se entra de fuera de casa **solo por Tailscale**: red privada cifrada entre los dispositivos de la cuenta de Gerard, sin puertos abiertos. La cuenta con la que se entra en Tailscale tiene que tener la verificación en dos pasos: quien entre en ella podría añadir un dispositivo a la red. Nada de Funnel ni de compartir la máquina con otras cuentas.
4. **Nada de IA externa con datos reales.** Si se usa IA, será un modelo **local** (por ejemplo, Ollama).
5. **Mínimo de datos** (sección 8.3).
6. **Argon2**, sesiones que caducan y bloqueo por intentos fallidos.
7. **Backups cifrados** con contraseña propia.
8. **Permisos por usuario en el backend**, con **tests** que lo comprueben.
9. Para los precios, solo se envían **identificadores** de producto, nunca importes.

**Riesgo real de un extracto:** no permite mover dinero, pero revela hábitos, ubicación aproximada, ingresos y patrimonio. Eso se puede usar para estafas dirigidas. Por eso se protege.

---

## 14. La maqueta

- **Archivo:** `maqueta/caudal-maqueta.html` (doble clic; solo carga las fuentes de Google Fonts si hay internet). La app real, en cambio, lleva las fuentes dentro (paquetes `@fontsource`): funciona sin internet y no hace peticiones a Google.
- **Versión editable en Claude:** https://claude.ai/artifact/DXDvWvm4wy3PE4RYRtcckQ (pulsar ▶ Play para usarla).
- **Todos los datos son inventados.** Se puede entrar como Gerard o Padres con cualquier contraseña.
- **Es la referencia visual oficial:** la app real debe parecerse a ella. Se puede mejorar, pero sin cambiar la estructura de las tres pestañas sin actualizar este documento.

**Estilo:** fondo `#F3F4F1`, tarjetas blancas con borde `#E3E5E0` y radio de 14 px, texto `#15181C`, gris `#5B616B`, barra lateral `#15181C`. Acento verde `#0E6B58` (ingresos y positivo), naranja `#C2581B` (gastos), rojo `#B42318` (superado o negativo), azul `#3555A0` (inversiones), verde claro `#9DB8AE` (liquidez). Tipografías **Space Grotesk** (títulos y cifras) y **Manrope** (texto). Formato español: `1.234,56 €`.

**Tema oscuro (Fase 5):** mismas variables con otros valores (fondo `#0F1215`, tarjetas `#171B20`, texto `#E8EAE6`, acento `#2A9D82`). Los colores se usan siempre por su variable (`--good`, `--warn`, `--info`, `--field`…), nunca escritos a mano en los componentes.

**Qué elemento va en qué fase:**

| Elemento | Fase |
|---|---|
| Acceso "¿Quién entra?" + contraseña, cerrar sesión | 1a |
| Estructura de 3 pestañas + barra lateral | 1c |
| Movimientos: indicadores, ingresos vs gastos, gasto por categoría, tabla, importar, añadir manual | 1b–1c |
| Patrimonio: indicadores, evolución, por entidad, reparto (solo liquidez al principio) | 1c |
| Indicador de backup | 1d |
| Presupuestos, avisos, recurrentes, objetivo de patrimonio | 2 |
| Pestaña Inversiones completa + inversiones en Patrimonio | 3 |

---

## 15. Roadmap por fases

> **Una fase o bloque por conversación** dentro del proyecto de Claude. Una fase está terminada cuando se cumplen sus criterios de "hecho". El detalle de cada fase (entregables, pasos, tests y cierre) está en `CLAUDE.md`.

### Fase 0: preparar el entorno (sin programar)
- [x] Instalar **Docker Desktop** (Windows, WSL2) y **desactivar el arranque automático**. Hecho en el portátil y en el PC de casa, con WSL limitado a 4 GB.
- [x] Instalar **Git** y **VS Code**. Repositorio **privado** en GitHub (opcional; nunca con datos).
- [x] Mantener el nombre de volumen actual del pendrive, **`Gerard`** (exFAT, 250 GB), y crear `CaudalBackups/` en él. Ningún otro pendrive debe llamarse igual, o la app podría guardar el backup en el que no toca.
- [x] Crear `CaudalBackups/` en OneDrive y anotar su ruta exacta → `C:\Users\gerar\OneDrive - udl.cat\Proyectos\CaudalBackups`.
- [ ] Elegir y **apuntar en papel** la contraseña de backup (solo letras sin acentos, números y guiones). **Imprescindible antes de la Fase 1d.**
- [x] Preparar `samples/imagin_ejemplo.xlsx` y `samples/wise_ejemplo.xlsx` con **datos inventados**.
- [x] Confirmar si la `Fecha` de imagin es fecha de Excel o texto → **texto `dd/mm/aaaa`** (sección 6.1).
- [x] Mirar qué exportan **Trade Republic** y **Scalable** → sus extractos no incluyen las inversiones: **se llevan a mano** (sección 6.3).
- **Hecho cuando:** `docker run hello-world` funciona y existen los ejemplos de imagin y Wise.

### Fase 1: MVP útil (Gerard)
**1a. Base + inicio de sesión** ✅ (2026-10-19, detalle en `docs/fases/FASE_1a.md`)
- Docker Compose (`app` + `db`), `.env.example`, `.gitignore`, Alembic con las tablas de movimientos.
- Asistente de primer arranque, login, sesión, caducidad, bloqueo y cerrar sesión. Pantalla "¿Quién entra?" como en la maqueta.
- **Hecho cuando:** se entra con los dos usuarios, cada uno ve su panel vacío y hay tests de permisos.

**1b. Importadores imagin + Wise** ✅ (2026-10-21, detalle en `docs/fases/FASE_1b.md`)
- Lectura y limpieza, concepto de Wise, huella, deduplicación, ignorar columnas del fondo y transferencias internas.
- Pantalla de importar con el resumen "leídos / nuevos / ya existían".
- **Filas que no se pueden leer:** nunca se descartan en silencio. El resumen indica la fila y el dato que ha fallado (*"Fila 5: no se ha podido leer el importe «-23 EUR»"*) y ofrece **añadir ese movimiento a mano** desde la misma pantalla. Si el saldo de imagin no cuadra entre dos filas, avisa de que puede faltar un movimiento.
- **Hecho cuando:** importar dos veces no duplica, los tests con `samples/` pasan y el saldo calculado cuadra con el extracto.

**1c. Categorización + pestañas Movimientos y Patrimonio** ✅ (2026-10-30, detalle en `docs/fases/FASE_1c.md`)
- Categorías, reglas, revisión y "¿Aplicar siempre?".
- **Estructura de 3 pestañas.** **Movimientos**: indicadores, gráficos, tabla con buscador y alta, edición y borrado manual. **Patrimonio**: con la liquidez de las cuentas (saldos de referencia). **Inversiones**: vacía con su mensaje.
- **Hecho cuando:** tras importar un mes real, todo lo que no sea Bizum queda categorizado y los gráficos coinciden con los totales.

**1d. Backups + accesos directos** ✅ (2026-10-30, detalle en `docs/fases/FASE_1d.md`)
- Backup cifrado, rotación, los 4 momentos, pendrive por nombre, indicador. Scripts de Windows y de Mac.
- **Hecho cuando:** se ha hecho una **restauración completa de prueba** desde el pendrive y desde OneDrive. Hecha desde OneDrive (y con un test que compara todas las tablas); desde el pendrive real y desde Google Drive, en la Fase R (R.3).

### Fase 2: control del gasto
- Presupuestos (OK / Al límite ≥ 90 % / Superado), avisos y pagos recurrentes.
- Selector de mes y comparativa con el anterior. Objetivo de patrimonio con hitos.
- **Hecho (2026-11-02):** detalle en `docs/fases/FASE_2.md`. Aplazado a la revisión final: comprobar con datos reales que Movimientos y Patrimonio se parecen a la maqueta completa (sección 17, pendiente 11).

### Fase 3: patrimonio e inversiones (Gerard)
- Tablas de inversiones (sección 8.4), cuentas **mixtas** (Trade Republic) y de **inversión** (Scalable).
- Buscador de productos y **servicio de precios** (Yahoo; Morningstar y CoinGecko cuando haya un fondo o una cripto) con caché, histórico, avisos de precio desactualizado y actualización cada 15 min.
- **Alta manual** de operaciones (vía principal, con "duplicar operación"), **plantilla de Excel** para el historial. Sin importadores de Trade Republic ni Scalable (sección 6.3).
- Cálculos: valor, FIFO, plusvalía latente y realizada, **XIRR**, rentabilidad anual, peor caída, comparativa con indexado, comisiones (TER), aportaciones y racha.
- Pestaña **Inversiones** completa y **Patrimonio** con inversiones (evolución apilada, por entidad, reparto por tipo).
- **Hecho cuando:** el valor de la cartera difiere menos del 1 % del que muestran los brokers el mismo día, y los tests de FIFO y XIRR pasan con casos calculados a mano.
- **Hecho (2026-11-05):** detalle en `docs/fases/FASE_3.md`. Aplazado a la revisión final: comparar con los brokers con las operaciones reales y probar con Yahoo real la búsqueda y los índices de la comparativa (sección 17, pendiente 11).

### Fase R: puesta en marcha (Gerard, en el Mac y en el PC)
- Decisión del 2026-11-05: **antes de la Fase 4**, Gerard empieza a usar lo suyo (imagin, Wise, Trade Republic y Scalable) con datos reales **en los dos equipos**, el MacBook y el PC de casa.
- **Sincronización por backups**, no por un servidor: cada equipo tiene su instancia y se pasan los datos con los backups cifrados de una carpeta de **Google Drive**, con una cuenta de Google solo para Caudal (verificación en dos pasos) y Drive para ordenadores en modo «duplicar archivos» (todo siempre en el disco). Sustituye a OneDrive UdL como destino de los backups en la nube.
  - Al **cerrar**: backup con número de versión, equipo y versión del esquema, y un **candado** en la carpeta («cerrado en el Mac, versión N»).
  - Al **abrir**: si el candado dice «abierto en el otro equipo», no arranca (se puede forzar). Si dice «cerrado, versión N» y esa copia aún no ha bajado, espera. Si hay una versión más nueva y no hay cambios locales sin copia, **restaura sola**. Si los dos equipos tienen cambios, **no decide**: enseña las dos versiones, se elige una y se guardan las dos. Si la copia viene de un esquema más nuevo, pide actualizar el código antes.
  - **Riesgo aceptado:** si se cambia de equipo antes de que Google Drive suba el candado (uno o dos minutos), el otro equipo no sabe que hay algo nuevo. La pantalla de inicio enseña «Última copia: equipo, fecha y hora» para notarlo, y los conflictos nunca borran copias.
  - Se descartaron: una sola instancia (obliga a estar en un equipo), el PC como servidor con VPN (PC siempre encendido), un servidor en la nube (los datos saldrían de casa), OneDrive personal (una sola cuenta personal por equipo), iCloud (espacio compartido con el iPhone y app de Windows más floja) y Syncthing (necesita los dos equipos encendidos a la vez).
- Además, la parte de Gerard de la **revisión final** (pendiente 11): backups y restauración reales, pendrive en WSL2 (pendiente 12), BD de pruebas fuera y desarrollo separado (pendiente 9), extractos reales de Wise (pendiente 10), categorización con datos reales y comparación de la cartera con los brokers.
- **Cambio (2026-12-01): servidor en casa (R.7).** Gerard quiere entrar desde el **móvil fuera de casa** sin pagar nada, y eso necesita un equipo encendido que conteste. La instancia real pasa a una **torre vieja de casa con Debian 13**, siempre encendida, y se entra por **Tailscale** (sin abrir puertos) desde el PC, el Mac y el móvil. Con una sola base de datos ya no hace falta la sincronización de arriba: el Mac y el PC quedan para desarrollar. Se descartaron: el PC siempre encendido; el portátil Acer viejo (2 GB de RAM y disco soldados); un servidor en la nube (los datos saldrían de casa); GitHub Pages o Google Drive como «servidor» (solo guardan o sirven archivos; Pages además es público); y rehacer la app sin backend (reescribirlo todo, sincronizar tres copias, y los precios necesitarían servidor igualmente por CORS). Detalle en la sección 10 y en `docs/fases/FASE_R.md` (secciones 10 y 11).
- **Hecho cuando:** Gerard usa Caudal con sus datos reales en la torre, desde el PC, el Mac y el móvil (también fuera de casa), y los criterios aplazados de su parte (1c, 1d, 2 y 3) están revisados. Lo de cambiar de equipo y ver lo último que hizo queda cubierto por tener una sola base.

### Fase 4: los padres
- Importadores de **CaixaBank** y **Sabadell** + **asistente genérico**.
- Gestión de usuarios en *Ajustes*.
- Usabilidad para los padres: textos claros, botones grandes, uso desde el móvil en la red de casa.
- **Hecho cuando:** los padres importan y revisan un mes solos.
- **En pausa (decisión del 2026-11-30):** hecha la 4.1 (Ajustes → Usuarios). El resto (CaixaBank, Sabadell, asistente genérico y usabilidad) se retoma cuando Gerard use ya lo suyo con datos reales.

### Fase 5: inteligencia y extras
- **Adelantada en parte (decisión del 2026-11-26):** mientras Gerard hace la R.4 y la R.5 con sus datos, se hacen los extras que eligió y que no dependen de los padres: **notas y etiquetas** en los movimientos, **deshacer una importación**, **exportar** (Excel e «Imprimir / Guardar como PDF»), **tema oscuro** y **«solo largo plazo»** en Inversiones. El resto (previsión, ganancias por año, modelo local, multidivisa) queda para después de la Fase 4.
- **Previsión** del gasto del mes siguiente.
- ~~**Categorización con un modelo local** (Ollama)~~ → **sugerencia con Naive Bayes** (decisión del 2026-11-30): un clasificador propio, en Python puro, que aprende de lo que cada usuario ya ha categorizado. Ollama obligaba a instalarlo en los dos equipos y a tener abierto un modelo de 2 a 4 GB, y aportaba poco frente a las reglas. Hecho en la 5.6.
- **Terminada el 2026-11-30** (detalle en `docs/fases/FASE_5.md`): sugerencia de categoría (5.6), previsión del gasto del mes siguiente (5.7) y ganancias realizadas por año (5.8). **Cambio (R.6e, 2026-12-03):** Gerard quitó la tarjeta «Ganancias por año» de Inversiones; el endpoint `GET /api/investments/realized` se mantiene (con sus tests) por si se recupera. En la misma pestaña, «Productos» y «Operaciones» son plegables y empiezan cerradas, con su número de elementos en el título. También se quitaron «¿Y si todo fuera a un indexado?» y la tarjeta «Dividendos» (los dividendos cobrados siguen en «Riesgo y costes»); Aportaciones, Rentabilidad por año y Riesgo y costes van en una fila. `GET /api/investments/benchmark` se mantiene, pero la pantalla ya no lo pide. **«Mis posiciones» se ordena (R.6f):** pulsando el título de Producto, Tipo, Valor, Plusvalía, % o Peso (un toque, de mayor a menor o A→Z; otro, al revés); en el móvil, con un desplegable «Ordenar por». Por defecto, Valor de mayor a menor; la elección se guarda en el navegador (`localStorage`, como el tema) y lo que no tiene precio va siempre al final. La plusvalía en € y en % van en columnas separadas, y el tipo, en la suya. «Mis posiciones» también se pliega y empieza cerrada, como «Productos» y «Operaciones». **Gráfico (R.6g):** debajo de los indicadores, «Ganado o perdido» con selector de cuenta (o todas) y de periodo (Día, Semana, Mes, Año, Todo), recordados en el navegador. Dibuja la **ganancia acumulada** desde el cierre del día de inicio, `V_t − V_inicio − Σ flujos`, no el valor: una compra no es una subida; un dividendo o una venta por encima del valor sí suman. Verde por encima de 0 y rojo por debajo; al pasar el dedo o el ratón se ve cada día. El % es Dietz modificado, como la rentabilidad por año. Mes, Año y Todo salen de la serie diaria de `portfolio.build`, que ahora acepta `account_id`. **«Día» y «Semana» como en el broker (decisión de Gerard, 2026-12-03):** Scalable y Trade Republic enseñan un punto cada 10 minutos, así que «Día» pide a Yahoo la cotización cada 5 minutos de los últimos 5 días (`range=5d&interval=5m`) y se queda con el último precio de cada tramo de 10 minutos del **último día con bolsa** (en fin de semana, el viernes; la cripto no cuenta para elegirlo). «Semana», cada hora (`interval=60m`). Misma fórmula de ganancia, con las participaciones de cada día × el precio de cada momento, desde el cierre anterior (`app/investments/intraday.py`). A Yahoo solo le llega el símbolo; las respuestas se guardan 5 minutos en memoria, nunca en la BD. Si Yahoo no da un producto, cuenta con su último cierre y se avisa; si no da ninguno, un punto por día. **Pantallas configurables (R.6m, 2026-12-04):** en **Ajustes → Pantallas**, para Patrimonio, Movimientos e Inversiones, una lista de indicadores (la fila de arriba) y otra de tarjetas, cada una con una casilla para que se vea o no y ▲▼ para ordenarla; «Volver al orden de fábrica». Nada se borra de la app: lo que Gerard quitó en la R.6 (tasa de ahorro, presupuestos, avisos, previsión, «¿Y si todo fuera a un indexado?», dividendos y ganancias por año) sigue ahí, oculto por defecto. Se guarda por usuario en el servidor (`users.layout`, JSONB, migración 0013; `GET/PUT /api/layout`), así es igual en el móvil y en el ordenador. El orden de fábrica y el ancho de cada tarjeta (rejilla de 6 columnas: entera, 2/3, media o 1/3) están en `frontend/src/layout.ts`; `components/Blocks.tsx` las pinta. Una tarjeta nueva en una versión futura aparece en su sitio de fábrica aunque el usuario ya hubiera guardado su orden. **Dinero oculto (R.6i, 2026-12-04):** cada sitio con dinero tiene **su propio ojo** al lado del título (cada indicador, cada gráfico, cada tarjeta, la tabla de movimientos, la de revisar, las posiciones y las operaciones). La primera vez todo sale como «••• €» y el ojo destapa solo esa tarjeta; lo que se deja elegido se recuerda en el navegador, por tarjeta (R.6k, `localStorage` `caudal.eye.<tarjeta>`). **Por banco y ojo general (R.6o, 2026-12-05):** en Movimientos, cada pestaña de banco recuerda sus ojos por separado (`caudal.eye.<tarjeta>@<cuenta>`; «Todo» sin sufijo): ocultar una tarjeta en «Todo» no la oculta en imagin. Al lado del título de cada pantalla hay un **ojo general** que lo enseña u oculta todo de golpe, en todas las pantallas y bancos: olvida lo elegido tarjeta a tarjeta y fija lo de por defecto (`caudal.eyes`); después, cada tarjeta se puede volver a cambiar sola. **Bancos en Movimientos (R.6k):** arriba, unas pestañas «Todo · imagin · Wise · …» (las cuentas que no son solo de inversión) eligen de qué banco son los indicadores, los gráficos y la tabla (`GET /api/dashboard/cashflow?account_id=` y el filtro `account` de la lista); se recuerda la última. **Pagos recurrentes (R.6l)** van en la fila de indicadores, en lugar de «Tasa de ahorro»: el total al mes en grande y la lista debajo, con barra para deslizar si hay muchos; siguen al banco elegido (`GET /api/recurring?account_id=`). Presupuestos, avisos y previsión siguen siendo de todas las cuentas. **Movimientos, solo flujo (R.6o, 2026-12-05):** «Dinero en cuentas» y «Tasa de ahorro» salen de Movimientos (decisión de Gerard: lo que es dinero que se tiene va en Patrimonio). El saldo de cada cuenta se ve en «Patrimonio por entidad» y la tasa, debajo de «Ahorro este mes» («· 23 % de lo que entró», `savings_rate` en el net-worth). Movimientos queda con Ingresos, Gastos, **Balance del mes** (ingresos − gastos, en verde o rojo, y debajo «Desde enero», el acumulado del año: `year_savings` en el cashflow; sigue al banco elegido) y Pagos recurrentes arriba (con menos de 4 indicadores se reparten el ancho). **Recurrentes a mano (R.6o):** con «+» en la tarjeta se apunta un pago recurrente que la detección no ve (nombre, importe, cada mes o cada año, primer cobro, cuenta y categoría opcionales; tabla `manual_recurring`, migración 0015). Sale desde el mes de su primer cobro con la etiqueta «a mano», se suma al total al mes y se edita o se quita pulsándolo. Los avisos y la previsión siguen usando solo lo detectado en los movimientos, para no contar dos veces. **Todos se editan o se borran** (lápiz y papelera en cada uno): uno detectado no se guarda (sale de los movimientos), así que al editarlo se crea uno «a mano» con esos datos y el detectado se oculta, y al borrarlo solo se oculta (`recurring_hidden`, por su concepto normalizado; migración 0016). Un detectado oculto no se enseña ni cuenta en ninguna parte (tampoco en avisos ni previsión). Abajo de la tarjeta, «N ocultos · volver a mostrar» los recupera todos. **Por categoría (R.6o):** la tarjeta de Movimientos tiene un selector «Gastos · Ingresos» (se recuerda en el navegador); `income_by_category` en el cashflow, con las devoluciones en su categoría de gasto. El donut enseña dinero y % en la leyenda, y al pasar el ratón el centro enseña esa porción. **Barra lateral (R.6o):** sin el recuadro «Solo en tu casa»; el usuario y «Cerrar sesión» van abajo a la izquierda (plegada, solo la inicial y el botón). Arriba a la derecha quedan «Importar extracto» e «Imprimir / PDF». **Menú del perfil (R.6o):** al pulsar el usuario se abre un menú hacia arriba con el tema (Auto · Claro · Oscuro), las copias de seguridad (estado de cada destino y «Hacer copia ahora»; el indicador de debajo del título se quita en el ordenador y, si hay un problema, la inicial lleva un punto rojo), **Cambiar contraseña** (pide la actual; un fallo cuenta como un intento de entrar, con el mismo bloqueo; mínimo 8 caracteres; cierra las demás sesiones), **Sesiones abiertas** (navegador y sistema de cada una, guardado al entrar en `sessions.user_agent`, migración 0017; cerrar una o «Cerrar las demás») y Cerrar sesión. **Patrimonio por banco (R.6o):** arriba, las mismas pestañas «Todo · imagin · Wise · Trade Republic · Scalable…» que en Movimientos, con todas las cuentas (también las de inversión); se recuerda la última y cada banco guarda sus ojos. Con una cuenta, `GET /api/dashboard/net-worth?account_id=` da su liquidez, lo invertido en ella (con el FIFO de esa cuenta para la plusvalía, como en el broker), su reparto por tipo, su ahorro y su evolución. **Objetivo de patrimonio** oculto por defecto (decisión de Gerard): se activa en Ajustes → Pantallas → Patrimonio y, como es del patrimonio entero, solo sale en «Todo». Los porcentajes, los precios de mercado y la forma de los gráficos se ven siempre; los formularios y la vista previa de una importación, también. Cómo: `MoneyScope` (components/MoneyScope.tsx) guarda el estado de su tarjeta; los formateadores de `format.ts` miran `moneyHidden()`, y cada componente que formatea dinero llama antes a `useMoneyHidden()` (o usa `<Money>`), que lo pone con el de su tarjeta. Regla para lo nuevo: **todo componente que formatee dinero llama a `useMoneyHidden()`**. **Posiciones por cuenta (R.6h, 2026-12-04):** dentro de la misma tarjeta del gráfico, debajo de la curva, un desplegable «Posiciones · <cuenta>» con las posiciones de la cuenta elegida arriba; al cambiar de cuenta cambian las posiciones (y sigue abierto o cerrado como estaba). Con «Todas las cuentas», todas juntas y con la columna «Broker» (`GET /api/investments/positions` sin `account_id`). Empieza cerrado y el orden elegido se recuerda. Cada una sale de `GET /api/investments/positions?account_id=`, con el FIFO, el coste y el peso **de esa cuenta**, como lo enseña cada broker (si un producto está en dos cuentas, el precio medio de cada una puede no coincidir con el global). **Cabecera (2026-12-03):** en grande, el **valor** de la cuenta elegida (o de todas); debajo, en pequeño y en verde o rojo, lo ganado o perdido en el periodo («▲ +3,31 € (+0,2 %) hoy»). Al pasar el dedo, el valor y lo ganado hasta ese punto, con su hora. El primer periodo se llama «Hoy». Diferencias esperadas con el broker: Yahoo da Xetra o Fráncfort con ~15 min de retraso y los brokers usan sus plazas (gettex abre de 8 a 22 h), y los valores con poco volumen se mueven a saltos. La **multidivisa en Wise** queda aplazada (necesita un extracto de ejemplo en otra divisa).
- **Exportar** informes (PDF / Excel), ganancias realizadas por año (informativo) y multidivisa en Wise.
- Opcionales: etiquetas, notas, deshacer importación, tema oscuro y "solo largo plazo" en inversiones.

### Fase 6: migración a Mac
El Mac ya está preparado para desarrollar desde el 2026-10-11 (sección 16.1). Desde la R.7 la instancia real está en la torre, así que pasarla al Mac (sección 16.2) ya no tiene sentido salvo que la torre se retire. Desde la R.7d (2026-12-02), el Mac entra por Tailscale y su instancia real está parada.

### Fase 7 (opcional): versión para el CV
Instancia **separada** con datos **100 % inventados**, README público para GitHub, capturas, tests y CI. **Nunca** conectada a la real.

---

## 16. Paso a Mac

### 16.1 Preparar el Mac para desarrollar (hecho el 2026-10-11)

MacBook Air M5 (Apple Silicon). En el Mac se desarrolla con una instancia aparte y los ejemplos inventados. Del 2026-11-05 al 2026-12-01 tuvo además una instancia real, sincronizada con el PC. Desde la R.7, la real está en la torre y el Mac entra por Tailscale.

1. **Docker Desktop**, versión *Apple chip*; al abrirlo por primera vez, instalar Rosetta si lo pide y desactivar *"Start Docker Desktop when you sign in"*. Comprobar con `docker run hello-world`.
2. **Git:** `xcode-select --install` y `git config --global user.name/user.email`.
3. **GitHub:** Homebrew, `brew install gh` y `gh auth login`.
4. **Proyecto:** `git clone https://github.com/Yarart3/caudal.git` en `~/Desktop/proyectos/caudal` (desarrollo, fuera de OneDrive). Desde la Fase R, la instancia real va aparte, en `~/Caudal` (`docs/fases/FASE_R.md`, sección 4).
5. **VS Code:** las mismas extensiones que en Windows y *Shell Command: Install 'code' command in PATH*.
6. **Google Drive** (desde la Fase R): Google Drive para ordenadores con la cuenta de Caudal, en modo *«Replicar archivos»*. La carpeta queda en `~/Library/CloudStorage/GoogleDrive-<correo>/Mi unidad/CaudalBackups` (comprobar con `ls -d ~/Library/CloudStorage/GoogleDrive-*/Mi\ unidad`). Antes era OneDrive de la UdL.
7. **Pendrive:** no hace falta para desarrollar. Si se conecta, aparece en `/Volumes/Gerard`.

### 16.2 Pasar la instancia real al Mac (Fase 6, después de la 1d)

Hay que tener en cuenta que el Mac es un portátil: los padres solo podrían entrar con el Mac en casa, encendido y con la app abierta, y el pendrive no estaría siempre conectado.

1. En Windows: **"Cerrar Caudal"** (hace el backup final).
2. En el Mac, ya preparado (16.1): `git pull`.
3. Crear el `.env` del Mac con la misma `BACKUP_PASSWORD` y:
   - `CLOUD_DIR="/Users/gerard/Library/CloudStorage/GoogleDrive-<correo>/Mi unidad/CaudalBackups"`.
   - El pendrive aparece en `/Volumes/Gerard`.
4. **"Restaurar backup"** con el último backup.
5. Abrir con `Caudal.command` (la primera vez, `chmod +x` y permitirlo en *Privacidad y seguridad*).
6. Comprobar que los totales coinciden con los del PC.

---

## 17. Pendientes y decisiones abiertas

| # | Pendiente | Cuándo |
|---|---|---|
| 1 | ~~Ruta exacta de OneDrive~~ → `C:\Users\gerar\OneDrive - udl.cat\Proyectos\CaudalBackups` | ✅ Fase 0 |
| 2 | ~~¿La `Fecha` de imagin es fecha o texto? ¿imagin exporta CSV?~~ → texto `dd/mm/aaaa`; solo Excel o PDF | ✅ Fase 0 |
| 3 | ~~Qué exportan Trade Republic y Scalable~~ → se llevan a mano (sección 6.3) | ✅ Fase 0 |
| 4 | Ejemplos de CaixaBank y Sabadell | Antes de la Fase 4 |
| 5 | ~~Confirmar las categorías iniciales~~ → se quedan las de la sección 9.4 | ✅ Fase 1c |
| 6 | ~~Objetivo de patrimonio de cada usuario~~ → cada usuario lo pone en Patrimonio → Objetivo | ✅ Fase 2 |
| 7 | ~~Destino de los backups tras graduarse (sustituir OneDrive UdL)~~ → Google Drive con una cuenta de Google solo para Caudal (también sirve para sincronizar el Mac y el PC); se configura en la R.1 | ✅ Decidido en la Fase R |
| 8 | El repositorio de GitHub es **público** (solo tiene código y datos inventados). Decidir si vuelve a ser privado | Cuando Gerard decida |
| 9 | ~~En el PC de casa, antes de meter datos reales: borrar la BD de pruebas, separar el desarrollo y elegir la `BACKUP_PASSWORD` definitiva~~ → instancia real y de desarrollo separadas en cada equipo (`docs/fases/FASE_R.md`, sección 4) | ✅ Fase R (R.1) |
| 10 | Al importar el primer extracto real de Wise, comprobar si aparecen tipos de fila que los ejemplos no tienen (intereses del fondo en fila propia, transferencias enviadas, conversiones). Si salen en errores o mal clasificados, pedir una fila de ejemplo inventada y añadir el caso | Primer uso real |
| 11 | **Revisión final con datos reales** (decisión de la Fase 1c: primero se hace todo funcional y al final se prueba y se retoca lo que no guste). Criterios aplazados: **1c** → tras importar un mes real, todo lo que no sea Bizum queda categorizado (después de pasar una vez por Revisar). **1d** → ~~restauración completa desde el pendrive real y desde la nube en el PC; con el pendrive desconectado, aviso y la nube sigue; los cuatro `.bat` en el PC~~ (hecho en la Fase R, R.3; queda el pendrive en el Mac). **2** → con extractos reales, Movimientos y Patrimonio se parecen a la maqueta; los Bizum no salen como recurrentes; los umbrales de los avisos (1,5× la media y 30 €) y la ventana de recurrentes (62 días) son razonables. **3** → con las operaciones reales (formulario o plantilla), el valor de la cartera difiere menos del 1 % del de Trade Republic y Scalable el mismo día; la búsqueda, «Comprobar precio» y los índices de la comparativa (`EUNL.DE`, `SXR8.DE`, `XEON.DE`) funcionan con Yahoo real; Inversiones y Patrimonio se parecen a la maqueta | Lo de Gerard, en la **Fase R**; lo de los padres, antes del 1.0 |
| 12 | ~~En Windows, comprobar que Docker Desktop (WSL2) monta el pendrive~~ → **no lo ve**: Docker Desktop no monta las unidades extraíbles (probado en el PC con el pendrive exFAT: monta una carpeta vacía). En Windows, la app guarda las copias del pendrive en `backups\pendrive` y los scripts las llevan al pendrive al abrir y al cerrar, y las traen antes de restaurar. En el Mac se sigue montando `/Volumes/Gerard` (sin probar todavía con el pendrive) | ✅ Resuelto en la Fase R (R.3) |
| 13 | **Servidor en casa (R.7):** cuando la torre lleve unas semanas funcionando bien, borrar las instancias reales del PC (`C:\Users\gerar\Caudal`) y del Mac (`~/Caudal`), que están paradas y se guardan como red de seguridad. Antes, hacer una última copia de cada una y guardarla aparte | Unas semanas después del 2026-12-02 |
| 14 | **Servidor en casa:** si la torre falla (es de 2014), el plan es montar otro equipo con `docs/fases/FASE_R.md` (sección 10.2) y restaurar el último backup del pendrive o de Google Drive. Revisar de vez en cuando con `estado.sh` que las copias y la subida a Drive siguen bien | Mantenimiento |

---

## 18. Referencias

- **RUMBO** (Dani Dominguez Quant), https://github.com/danidm98/rumbo, **licencia MIT**. App local de patrimonio e inversiones (Python + Flask) que inspiró la parte de inversiones de Caudal: fuentes de precios (Morningstar, Yahoo, CoinGecko), FIFO, TIR, comparativa con indexado, valores anotados a mano, plantilla de importación. **Si se reutiliza código suyo, hay que mantener su aviso de copyright y licencia MIT** en los archivos copiados o en un `THIRD_PARTY_NOTICES.md`.

---

## 19. Instrucciones para Claude en este proyecto

- **Idioma:** español.
- **Sistema:** se desarrolla sobre todo en **macOS** (Apple Silicon, zsh); todo debe funcionar también en **Windows** (scripts para los dos y rutas en `.env`). Los comandos, primero en zsh y, si cambian, en PowerShell. Desde la R.7, la instancia real está en la torre (**Debian**, bash, por SSH): lo que se ejecute allí va en bash, y se actualiza con `scripts/linux/actualizar.sh`.
- **Forma de trabajar:** una fase o bloque por conversación. Seguir `CLAUDE.md`, leer este documento al empezar y respetar sus decisiones. Si algo cambia, proponer la actualización de este documento.
- **Entregables:** archivos completos, listos para usar, con **pasos exactos** para ejecutarlos. Sin TODOs ni plantillas a medias.
- **Diseño:** seguir la maqueta (`maqueta/caudal-maqueta.html`) y el estilo de la sección 14.
- **Formatos bancarios:** no inventarlos. Si falta un ejemplo, pedirlo con datos inventados.
- **Privacidad:** no pedir ni usar datos reales. Si el usuario los pega, avisarle y no reutilizarlos.
- **Calidad:** tests para importadores, huellas, transferencias internas, permisos, FIFO y XIRR. Dinero en `Decimal` / `NUMERIC`.
- **Honestidad:** señalar riesgos reales y compromisos en lugar de dar por buena cualquier opción.
