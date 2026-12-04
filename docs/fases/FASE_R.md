# Fase R · Puesta en marcha en el Mac y en el PC

> **Versión:** `0.6.1` (al cerrar) · **Fechas:** desde 2026-11-05 · **Estado:** ⏳ en curso. R.1, R.2, R.3 y R.7 (con el Mac, R.7d) terminadas; quedan R.4 a R.6 (datos reales)

El objetivo de la Fase R es **usar Caudal de verdad**, con los datos de Gerard, sin estar atado a un equipo.

> **Cambio de modelo (2026-12-01, R.7):** la instancia real ya **no** vive en el Mac y en el PC. Vive en un **servidor en casa**: una torre vieja con Debian, siempre encendida, a la que se entra desde el PC, el Mac y el **móvil, también fuera de casa**, por **Tailscale** (red privada entre los dispositivos de Gerard, sin abrir puertos). Con una sola base de datos ya no hace falta sincronizar. Los detalles están en la [sección 10](#10-servidor-en-casa-r7). Las secciones 3 a 5 explican cómo funcionaba antes (R.1 a R.3): el código de la sincronización se conserva, pero ya no se usa con los datos reales.

Hasta el 2026-12-01, cada equipo tenía su propia instancia real, y las dos se sincronizaban a través de los **backups cifrados en Google Drive**: al cerrar en uno se guardaba una versión nueva, y al abrir en el otro se restauraba sola. Para programar, cada equipo tiene además una instancia de desarrollo aparte, con datos inventados (eso sigue igual).

Este documento explica qué se ha hecho, cómo y por qué. Se irá completando hasta el cierre de la fase.

---

## Índice

1. [Resumen y estado](#1-resumen-y-estado)
2. [Decisiones de la fase](#2-decisiones-de-la-fase)
3. [Cómo funciona la sincronización](#3-cómo-funciona-la-sincronización)
4. [Dos instancias en cada equipo](#4-dos-instancias-en-cada-equipo)
5. [El pendrive en Windows](#5-el-pendrive-en-windows)
6. [Problemas encontrados y cómo se resolvieron](#6-problemas-encontrados-y-cómo-se-resolvieron)
7. [Criterios de "hecho"](#7-criterios-de-hecho)
8. [Guía para R.4 y R.5](#8-guía-para-r4-y-r5-con-tus-datos-sin-claude)
9. [Chuleta de comandos](#9-chuleta-de-comandos)
10. [Servidor en casa (R.7)](#10-servidor-en-casa-r7)
11. [Apuntes para aprender (R.7)](#11-apuntes-para-aprender-r7)

---

## 1. Resumen y estado

| Parte | Qué | Commit | Estado |
|---|---|---|---|
| R.1a | El destino en la nube pasa a llamarse `cloud` (`CLOUD_DIR`), con la etiqueta «Google Drive»; migración `0007` | `rename onedrive backup destination to cloud with google drive label (phase R, step R.1a)` | ✅ |
| R.1b | Google Drive en el Mac y en el PC; desarrollo y real separados en cada equipo | `fix volume name in mac script messages (phase R, step R.1b)` | ✅ |
| R.2a | Versión de cada base (`sync_state`, migración `0008`), candado y decisión al abrir | `add sync state, lock file and open decision (phase R, step R.2a)` | ✅ |
| R.2b | Comandos `python -m app.sync` open, close y status: esperar, restaurar, conflictos, `git pull` | `add sync open and close commands with conflict handling (phase R, step R.2b)` | ✅ |
| R.2c | Los scripts de abrir, cerrar y restaurar usan la sincronización; «Última copia» en la pantalla de inicio | `add sync to open, close and restore scripts and last copy on login (phase R, step R.2c)` | ✅ |
| R.3 | Mac → PC → Mac de verdad; pendrive en Windows copiado desde los scripts; restauraciones reales | `copy backups to the windows pendrive from the scripts instead of mounting it (phase R, step R.3)` | ✅ |
| R.4 | Movimientos con los extractos reales (imagin y Wise) | | ⬜ |
| R.5 | Inversiones con las operaciones reales (Trade Republic y Scalable) | | ⬜ |
| R.6 | Arreglos de lo que falle o moleste en el uso real | | ⏳ |
| R.6a | Móvil: barra de abajo con «+», cabecera mínima, pestaña «Más» y cifras de dos en dos; en el ordenador, solo la barra lateral; el mes se mantiene al cambiar de pestaña. Prototipo en `maqueta/caudal-movil.html` | `add mobile bottom navigation and keep the month across tabs (phase R, step R.6a)` | ✅ |
| R.6b | Bizum de imagin a «Bizum enviado» y «Bizum recibido» (migración `0012`); siguen fuera de los recurrentes | `send imagin bizum to their own categories (phase R, step R.6b)` | ✅ |
| R.6c | Importar el CSV de transacciones de Scalable tal cual (Inversiones → Importar historial) | `import the scalable transactions csv (phase R, step R.6c)` | ✅ |
| R.6d | Importar la exportación de transacciones de Trade Republic (solo compras, ventas y dividendos) | `import the trade republic transactions csv (phase R, step R.6d)` | ✅ |
| R.6e | Inversiones: «Productos» y «Operaciones» plegables; fuera la tarjeta «Ganancias por año» | `fold products and operations and drop yearly gains card (phase R, step R.6e)` | ✅ |
| R.6e | Inversiones: fuera «¿Y si todo fuera a un indexado?» y «Dividendos»; aportaciones, rentabilidad y costes en una fila | `drop benchmark and dividends cards from investments (phase R, step R.6e)` | ✅ |
| R.6f | «Mis posiciones» se ordena por producto, tipo, valor, plusvalía (€ y %) o peso, y lo recuerda | `sort positions by any column (phase R, step R.6f)` | ✅ |
| R.6f | «Mis posiciones» plegable, como Productos y Operaciones | `fold the positions card (phase R, step R.6f)` | ✅ |
| R.6g | Gráfico de Inversiones: ganado o perdido por cuenta y periodo (Día, Semana, Mes, Año, Todo), recordado | `add investments period chart api` · `add investments period chart (phase R, step R.6g)` | ✅ |
| R.6g | «Día» cada 10 minutos y «Semana» cada hora, con la cotización de Yahoo dentro del día, como Scalable y Trade Republic | `show the intraday curve in the investments chart (phase R, step R.6g)` | ✅ |
| R.6g | Cabecera del gráfico: el valor en grande y lo ganado o perdido debajo; «Día» pasa a «Hoy» | `show the value on top of the investments chart (phase R, step R.6g)` | ✅ |
| R.6g | Corregido: en «Hoy» y «Semana» faltaba el producto que cotiza en peniques (GBp) | `convert pence in the intraday chart (phase R, step R.6g)` | ✅ |
| R.6h | Posiciones separadas por cuenta, cada una plegable, justo debajo del gráfico | `split positions by account (phase R, step R.6h)` | ✅ |
| R.6h | Las posiciones van dentro de la tarjeta del gráfico y siguen a la cuenta elegida arriba | `show the chosen account's positions inside the chart card (phase R, step R.6h)` | ✅ |
| R.6i | Dinero oculto por defecto; el ojo de la cabecera lo enseña | `hide money by default behind an eye button (phase R, step R.6i)` | ✅ |
| R.6i | Un ojo en cada tarjeta con dinero en lugar de uno general | `give each money card its own eye (phase R, step R.6i)` | ✅ |
| R.6j | Corregido: el extracto real de Wise daba «No se encuentra la columna Fecha» (declara su hoja como A1:A1) | `read wise statements that declare a wrong sheet size (phase R, step R.6j)` | ✅ |
| R.6k | Se recuerda cada ojo; pestañas de banco en Movimientos («Todo» y cada banco) | `remember the eyes and add bank tabs to movements (phase R, step R.6k)` | ✅ |
| R.6l | «Pagos recurrentes» en el sitio de «Tasa de ahorro», con lista deslizable y por banco | `move recurring payments into the kpi row (phase R, step R.6l)` | ✅ |
| R.6m | Ajustes → Pantallas: elegir qué tarjetas salen en cada pestaña y su orden; lo quitado en la R.6 vuelve, oculto | `let each user choose and order the cards of each screen (phase R, step R.6m)` | ✅ |
| R.6n | «Categorías» (Ajustes) y la lista de «Movimientos», plegables y recordadas | `fold categories and the movements list (phase R, step R.6n)` | ✅ |
| R.6n | «Reglas» (Ajustes), también plegable | `fold the rules card (phase R, step R.6n)` | ✅ |
| R.6n | «Pantallas» (Ajustes), también plegable | `fold the screens card (phase R, step R.6n)` | ✅ |
| R.7a | Servidor en casa: `docker-compose.server.yml` y `scripts/linux/` (actualizar, restaurar, restablecer, estado) | `add home server compose file and linux scripts (phase R, step R.7a)` · `check backup folders with sudo and show cloud upload in server status (phase R, step R.7a)` | ✅ |
| R.7b | Restaurar sobre una base vacía (servidor recién montado) sin copia previa | `skip the backup before restoring onto an empty database (phase R, step R.7b)` | ✅ |
| R.7c | Documentación del servidor en casa | `docs: record home server and tailscale access (phase R, step R.7c)` | ✅ |
| R.7d | Mac: Tailscale, clave SSH y retirar su instancia real (2026-12-02) | `docs: record mac access to the home server (phase R, step R.7d)` | ✅ |

**Tests:** 766 en total (3 nuevos en la R.7). ruff, ESLint, Prettier y el build, sin avisos. Los scripts de `scripts/linux/` pasan `bash -n` y shellcheck, y se han probado en la torre.

**Hasta la R.3, tests:** 693 en total (70 nuevos). ruff, ESLint, Prettier y el build, sin avisos. Los scripts de Windows se han probado en el PC; los del Mac, en el Mac.

---

## 2. Decisiones de la fase

- **Instancia real en el Mac y en el PC**, sincronizadas por los backups (2026-11-05). Otras opciones, como tener la base solo en un equipo y entrar desde el otro, obligaban a dejar un equipo encendido y en casa.
- **Google Drive con una cuenta de Google creada solo para Caudal**, con verificación en dos pasos, en modo **«Replicar archivos»**: todo está en el disco, así que Docker ve la carpeta aunque no haya conexión. Sustituye a OneDrive de la UdL, que se desactivará al acabar la carrera. Los backups van cifrados, así que Google no puede leerlos.
- **En el código, el destino se llama `cloud`** (`CLOUD_DIR`, `/backups/cloud`, `backup_log.destination = 'cloud'`) y la etiqueta visible es «Google Drive». Si algún día se cambia de proveedor, solo cambia la etiqueta.
- **Versiones con identificador único y su historia (`lineage`)**, no un simple contador: con un contador, dos versiones 6 hechas en equipos distintos no se distinguirían.
- **«Cambios sin copia» quiere decir «la sesión no se cerró con Cerrar Caudal»**, no un recuento de filas. Ante la duda, pregunta: si se añadiera una tabla y se olvidara contarla, se perderían datos sin avisar.
- **Abrir a la fuerza se queda el candado.** Lo normal es forzar cuando el otro equipo se apagó sin cerrar.
- **El correo de la cuenta de Google no está en el repositorio**, que es público: en la documentación sale como `GoogleDrive-<correo>`.
- **Carpeta del pendrive por instancia** (`USB_FOLDER`): `CaudalBackups` para la real y `CaudalBackupsDev` para desarrollo.

**Decisiones de la R.7 (2026-12-01): servidor en casa**

- **Por qué:** Gerard quiere entrar desde el **móvil fuera de casa**, sin pagar nada. Para eso tiene que haber un equipo encendido que conteste. Ni Google Drive ni GitHub pueden ejecutar la app: solo guardan archivos, y GitHub Pages solo sirve páginas estáticas, públicas aunque el repositorio sea privado. Rehacer Caudal para que funcione sin servidor, con los datos en el navegador de cada dispositivo, supondría reescribir todo el backend y sincronizar tres copias. Además, los precios de Yahoo no se pueden pedir desde el navegador (CORS).
- **La torre vieja de casa como servidor**, mejor que el portátil Acer ES1-132: 2 GB de RAM soldados frente a 8 GB, eMMC soldado frente a un SSD que se puede cambiar, y Wi‑Fi frente a cable. Además, arranca sola al volver la luz. Se descartaron dejar el PC encendido, comprar una Raspberry Pi y un servidor en la nube (créditos del Student Pack), que sacaría los datos de casa y los expondría a internet.
- **Debian 13 sin escritorio**, mejor que Windows: Windows 10 ya no recibe parches desde octubre de 2025, la torre no cumple los requisitos de Windows 11, y Docker Desktop necesita una sesión iniciada para arrancar. Con Debian, Docker es nativo, arranca solo, gasta ~600 MB y se actualiza solo (`unattended-upgrades`).
- **Tailscale** (red privada WireGuard entre los dispositivos de una cuenta): **no se abre ningún puerto** en el router y la app sigue sin estar en internet. Solo los dispositivos de la cuenta ven `caudal`. La regla 3 de CLAUDE.md se mantiene.
- **Una sola instancia real:** sobra la sincronización por candado. El Mac y el PC quedan **solo para desarrollar**. Su instancia real se para y se guarda unas semanas como red de seguridad.
- **Pendrive propio en la torre** (`CAUDAL`, exFAT), siempre conectado. exFAT para poder leerlo en el PC o el Mac si la torre muere.
- **Google Drive con rclone**, porque en Linux no hay app de Google Drive. Con el permiso **`drive.file`**, rclone solo ve lo que sube él (la carpeta `CaudalServidor`), no el resto del Drive. Además, **solo copia, nunca borra**: si la carpeta local se vaciara por error, en Drive no se pierde nada. Como el Mac y el PC tienen Drive en modo «duplicar», bajan esa carpeta solos: más copias sin hacer nada.
- **Actualizar es a propósito:** un `git push` no cambia la torre. Se actualiza con `scripts/linux/actualizar.sh`, que hace antes un backup porque la versión nueva puede traer migraciones. La torre construye la imagen ella misma (i3 y 8 GB).
- **Deploy key de solo lectura** para que la torre lea el repositorio: si alguien la robara, no podría escribir en él ni entrar en la cuenta de GitHub.

El detalle técnico está en `docs/DISENO.md` (sección 10, «Decisiones de implementación (Fase R)» y «(Fase R: servidor en casa)»).

---

## 3. Cómo funciona la sincronización

Cada base guarda en la tabla `sync_state` **qué versión tiene**: un número para enseñarlo, un identificador único y la lista de versiones de las que viene. Esa fila viaja dentro de los backups.

En la carpeta de Google Drive hay un **candado**, `caudal-sync.json`, que dice qué equipo tiene Caudal abierto o cuál lo cerró el último, con qué versión y en qué copia (nombre, tamaño y SHA-256).

**Al abrir** («Caudal», antes de arrancar la app), según el candado y la versión de este equipo:

| Situación | Qué hace |
|---|---|
| Todavía no hay candado | Abre con lo que hay |
| La versión es la misma | Abre |
| Hay una versión más nueva que contiene la de aquí, y aquí no quedó nada sin cerrar | **La restaura sola** |
| Base vacía (equipo nuevo) | Restaura sola la última |
| Los dos equipos tienen cambios | **Pregunta**: 1 = la del otro, 2 = la de aquí. Las dos se guardan en `conflictos/` |
| Caudal está abierto en el otro equipo | No abre, salvo que lo confirmes |
| La copia es de un código más nuevo | Pide hacer `git pull` |
| La copia todavía no ha bajado de Drive | Espera hasta 5 minutos y después deja abrir con lo de aquí, sin perder la otra |

**Al cerrar** («Cerrar Caudal»): versión nueva → backup → candado «cerrado en este equipo, versión N». Si la copia no llega a Google Drive, el candado no se toca y el otro equipo no ve esa versión.

**Restaurar a mano** («Restaurar backup»): lo restaurado recibe una versión nueva que contiene las del candado. Si no, al abrir se cambiaría sola por la última.

**«¿Quién entra?»** enseña «Última copia: Mac, hoy 22:30 · versión 3». Sirve para notar el riesgo aceptado: si se cambia de equipo antes de que Drive suba el candado, el otro equipo no sabe que hay algo nuevo.

---

## 4. Dos instancias en cada equipo

| | Real (para usar) | Desarrollo (para programar) |
|---|---|---|
| Carpeta en el Mac | `~/Caudal` | `~/Desktop/proyectos/caudal` |
| Carpeta en el PC | `C:\Users\gerar\Caudal` | `C:\Users\gerar\Desktop\proyectos\caudal` (hasta el 2026-11-26, `C:\Users\gerar\Proyectos\caudal`) |
| `COMPOSE_PROJECT_NAME` | `caudal` | `caudal-dev` |
| Navegador | `localhost:8080` | `localhost:8081` |
| Google Drive (`CLOUD_DIR`) | `Mi unidad/CaudalBackups` | `Mi unidad/CaudalBackupsDev` |
| Pendrive (`USB_FOLDER`) | `CaudalBackups` | `CaudalBackupsDev` |
| `BACKUP_PASSWORD` | La definitiva, la misma en los dos equipos y en papel | Una de prueba, la misma en los dos equipos |
| `DEVICE_NAME` | `mac` / `pc` | `mac` / `pc` |

En la carpeta real **solo se hace `git pull`**: nunca se edita código ahí. El Escritorio del PC no se sincroniza con OneDrive (es `C:\Users\gerar\Desktop`), así que el repositorio de desarrollo puede estar ahí. Dos carpetas con el mismo `COMPOSE_PROJECT_NAME` comparten contenedores y base de datos: por eso hay **una sola** carpeta de desarrollo por equipo. Una carpeta **sin `.env`** no se usa nunca con `docker compose`: `docker-compose.yml` lleva `name: caudal`, el de la instancia real. Las dos instancias pueden estar abiertas a la vez, porque usan puertos distintos.

---

## 5. El pendrive en Windows

En el PC se comprobó que **Docker Desktop no ve las unidades extraíbles** de Windows: con el pendrive `Gerard` (exFAT) conectado, dentro del contenedor salía una carpeta vacía creada por el propio Docker. Por eso, en Windows el pendrive ya no se monta:

1. La app guarda las copias del «pendrive» en `backups\pendrive`, dentro de la carpeta de la instancia, en el disco `C:`, que Docker sí ve.
2. Al abrir y al cerrar, el script lleva al pendrive las copias nuevas y deja solo las `BACKUP_KEEP` más recientes. Cada copia se escribe primero como `.partial` y después se renombra.
3. Antes de restaurar, el script trae del pendrive las copias que falten, para que «Restaurar backup» las liste.
4. «Pendrive ✓» solo sale si el pendrive estaba conectado al abrir.

En el Mac se sigue montando `/Volumes/Gerard` directamente. Todavía no se ha probado allí con el pendrive.

---

## 6. Problemas encontrados y cómo se resolvieron

| Problema | Causa | Solución |
|---|---|---|
| El script del Mac se quedaba esperando y la app no arrancaba | El `.env` no acababa en salto de línea y `set_env` pegó una variable a la anterior (`PRICE_MAX_AGE_HOURS=6COMPOSE_PROJECT_NAME=…`) | `set_env` añade el salto de línea que falte antes de escribir |
| El Mac arrancaba con el código viejo | «Caudal» hacía `up -d` sin reconstruir la imagen | «Caudal» hace `docker compose build --quiet app` antes de abrir (con caché, segundos) |
| En el Mac salía `«�` en el aviso del pendrive | El bash 3.2 de macOS lee el primer byte de `»` como parte del nombre de la variable | `${etiqueta}»` |
| El `.env` de desarrollo del Mac tenía la configuración real | El `git clone` de `~/Caudal` no se hizo y el resto de comandos se ejecutaron en la carpeta de desarrollo | Se rehízo cada `.env` y se borraron las bases afectadas (solo datos de prueba). Los comandos que crean un `.env` comprueban ahora en qué carpeta están |
| Dos copias del mismo minuto se pisaban en `conflictos/` | Los backups se llaman por minuto | Las copias de conflicto llevan delante el equipo y la versión: `pc-v1_caudal_….dump.enc` |
| Un candado «sin versión» hacía intentar restaurar una copia que no existe | El primer equipo abrió y cerró sin que la copia llegara a Drive | Un candado sin versión no trae nada |
| En Git Bash, Docker recibía rutas rotas | Git Bash convierte las rutas tipo `/x` | `MSYS_NO_PATHCONV=1` delante de `docker run` / `docker exec` con rutas |
| Una comprobación decía que todos los archivos tenían CRLF | En Git Bash, el patrón `$'\r'` llega vacío a `grep` | Se usa `git ls-files --eol` y `file` |
| Seis archivos del PC tenían CRLF | Se sacaron del repositorio antes de que existiera `.gitattributes` | Se borraron y se volvieron a sacar con `git checkout` |
| «Pendrive ✗» en Windows con el pendrive conectado | Docker Desktop no ve las unidades extraíbles | Copiar desde los scripts (sección 5) |
| La instancia real y la de desarrollo escribían en la misma carpeta del pendrive | Solo había `CaudalBackups` | `USB_FOLDER` por instancia |
| **R.7:** al quitar el escritorio de Debian, `apt autoremove` acababa con `dpkg returned an error code` | Se estaba borrando el escritorio desde dentro del propio escritorio | `systemctl set-default multi-user.target`, reiniciar en modo texto, y `dpkg --configure -a` + `apt -f install` |
| **R.7:** `estado.sh` decía que el pendrive y la carpeta de la nube no estaban disponibles, y sí lo estaban | Son del usuario de la app (uid 10001, permisos `700`) y `gerard` no puede mirar dentro | El script comprueba el marcador con `sudo` cuando no tiene permiso |
| **R.7:** la primera restauración en la torre fallaba con `relation "backup_log" does not exist` y no restauraba nada | La base estaba recién creada, sin tablas (la app no había arrancado nunca). La copia previa a la restauración se hacía, pero fallaba al apuntarse en `backup_log` | Si la base no tiene el esquema (`alembic_version`), no se hace copia previa: no hay nada que guardar. Con test |
| **R.7:** las cifras de la torre no coincidían con las del PC | El candado de Drive se había quedado en el 8 de noviembre: los cambios posteriores del PC no estaban en ninguna copia de cierre | Se hizo un backup nuevo de la instancia real del PC (`python -m app.backup run`) y se restauró ese |
| **R.7:** `estado.sh` enseñaba las copias más antiguas | Mostraba las últimas 8 líneas de una lista que va de la más reciente a la más antigua | `head` en lugar de `tail` |
| **R.7d:** al borrar el archivo temporal que permitía la contraseña, la torre pasó a aceptar contraseña **desde cualquier sitio** (`Permission denied (publickey,password)`) | En `/etc/ssh/sshd_config.d/` ya no estaba `10-solo-claves.conf`, solo el temporal. Sin ningún archivo, vale lo que trae Debian por defecto (`PasswordAuthentication yes`) | Se volvió a crear `10-solo-claves.conf`, comprobando con `sshd -t` antes de reiniciar. Después de tocar SSH, se comprueba siempre con `ssh -o PubkeyAuthentication=no gerard@caudal`: debe decir **solo** `(publickey)` |

---

## 7. Criterios de "hecho"

| Criterio | Estado |
|---|---|
| Al pasar de un equipo a otro se ve lo último que se hizo | ✅ Probado con las dos instancias (desarrollo PC → Mac → PC, y real Mac → PC) |
| Restauración real desde Google Drive | ✅ Es lo que hace cada equipo al traer la versión del otro |
| Restauración real desde el pendrive | ✅ En el PC, borrando antes la copia intermedia |
| Con el pendrive desconectado, aviso y Google Drive sigue | ✅ |
| **R.7:** la instancia real funciona en la torre, con los datos del PC | ✅ 2026-12-02 |
| **R.7:** se entra desde el móvil con datos móviles (Tailscale) | ✅ |
| **R.7:** tras un corte de luz, la torre arranca sola y Caudal también | ✅ Desenchufada y vuelta a enchufar |
| **R.7:** restauración real en la torre desde el pendrive y desde Google Drive (bajada con rclone) | ✅ |
| **R.7:** `actualizar.sh` trae un commit nuevo, hace backup, reconstruye y arranca | ✅ Con el arreglo de la R.7b |
| **R.7:** el Mac entra por Tailscale y su instancia real queda retirada | ✅ 2026-12-02. `http://caudal:8080` desde Chrome (app en el Dock); `ssh gerard@caudal` con clave, y la torre rechaza la contraseña (`Permission denied (publickey)`); `~/Caudal` parada con su volumen; `caudal-dev` sigue en el 8081 |
| Gerard usa Caudal con sus datos reales (ahora, en la torre) | ⬜ R.4 y R.5 |
| Tras importar un mes, todo lo que no es Bizum queda categorizado | ⬜ R.4 |
| El valor de la cartera difiere menos del 1 % del de los brokers | ⬜ R.5 |

---

## 8. Guía para R.4 y R.5 (con tus datos, sin Claude)

Estos dos pasos los haces tú, en la **instancia real**, porque usan tus datos. Desde la R.7 está en la torre: **`http://caudal:8080`**, desde cualquier dispositivo con Tailscale. Donde abajo dice «`git pull` y abre con Caudal», ahora es `bash scripts/linux/actualizar.sh` en la torre; y donde dice «Cerrar Caudal y abre en el otro equipo», ya no hace falta: todos los equipos ven la misma base. A Claude solo se le pasan **resultados sin datos** («3 filas con error en la columna Importe», «diferencia del 0,4 %») y, si algo falla, **una fila de ejemplo inventada** con el mismo formato.

### R.4 · Movimientos reales
1. `git pull` en la carpeta real y abre con «Caudal».
2. Descarga de imagin y de Wise los extractos de los últimos **3 a 6 meses** (imagin: Excel; Wise: el `.xlsx` en EUR).
3. **Movimientos → Importar extracto bancario.** Crea la cuenta la primera vez («Crear cuenta»). Importa los dos bancos del mismo periodo: al importar el segundo, las recargas imagin → Wise se emparejan como internas.
4. En cada resumen, mira **con error** y los **avisos de saldo**:
   - Fila con error → «Añadir a mano» y apunta el tipo de error (no el dato).
   - Aviso de saldo → puede faltar un movimiento: comprueba que el extracto cubre todas las fechas.
   - **Pendiente 10 (Wise):** si salen tipos de fila raros (intereses del fondo, conversiones, transferencias enviadas) en errores o mal clasificados, haz una fila inventada con el mismo formato y pásamela.
5. **Revisar:** pon la categoría de lo pendiente y acepta «¿Aplicar siempre?» cuando tenga sentido. Los Bizum se quedan para revisar uno a uno.
6. **Criterio de la 1c:** después de pasar una vez por Revisar, importa un mes nuevo. Todo lo que no sea Bizum debe quedar categorizado. Si no, anota qué tipo de concepto falla (por ejemplo, «una tienda de ropa con el nombre cortado»).
7. **Criterios de la 2:** Movimientos y Patrimonio se parecen a la maqueta; los Bizum no salen en «Pagos recurrentes»; los avisos (1,5× la media y 30 €) y la ventana de recurrentes (62 días) te parecen razonables.
8. «Cerrar Caudal», abre en el otro equipo y comprueba que está todo.

### R.5 · Inversiones reales
1. **Inversiones → Añadir cuenta:** Trade Republic (**mixta**) y Scalable (**inversión**).
2. **Añadir producto** por cada ETF o ETC, con el símbolo de Xetra (`XXXX.DE`) y «Comprobar precio». Si tienes cripto, prueba primero su símbolo de Yahoo en euros (`BTC-EUR`). Si Yahoo no lo tiene, dímelo: habría que añadir CoinGecko.
3. **Historial:** «Importar historial» con la plantilla (vista previa → confirmar) o, si no recuerdas cada compra, una **posición inicial** por producto (DISENO §7.4).
4. **Efectivo de Trade Republic:** apúntalo en Movimientos («Añadir movimiento»), con los intereses de cada mes en la categoría *Intereses*.
5. **Criterio de la 3:** el mismo día y a la misma hora, compara el valor de cada posición y el total con lo que enseñan Trade Republic y Scalable. La diferencia tiene que ser **menor del 1 %**. Si no, mira primero si es por la hora del precio («~15 min» / «Cierre») o por una operación que falta.
6. Comprueba que la comparativa «¿Y si todo fuera a un indexado?» carga los tres índices (`EUNL.DE`, `SXR8.DE`, `XEON.DE`).

### R.6 · Arreglos
Lo que falle o moleste en la R.4 y la R.5 se arregla con tests y ejemplos inventados. Cuando todo esté bien, se cierra la fase (`docs: close phase R`).

---

## 9. Chuleta de comandos

| Para qué | Comando |
|---|---|
| Ver la versión de aquí y lo que dice Google Drive | `docker compose exec app python -m app.sync status` |
| Abrir / cerrar / restaurar | Accesos directos «Caudal», «Cerrar Caudal», «Restaurar backup» de la carpeta de la instancia |
| Saber en qué carpeta estás | `pwd` (y mira el puerto del navegador: 8080 real, 8081 desarrollo) |
| Ver el candado | `cat ".../Mi unidad/CaudalBackups/caudal-sync.json"` |
| Ver qué ve Docker en el pendrive (Windows, Git Bash) | `MSYS_NO_PATHCONV=1 docker exec caudal-app-1 ls -la /backups/usb` |

---

## 10. Servidor en casa (R.7)

### 10.1 Cómo queda

```text
  Móvil (4G o Wi‑Fi)   Mac   PC de casa
          │             │        │       app Tailscale en cada uno, misma cuenta
          └─────────────┼────────┘
                        │  túnel cifrado (WireGuard), sin puertos abiertos en el router
                        ▼
   Torre «caudal» (Debian 13, por cable, siempre encendida)
   ├─ Docker: app + db   (docker-compose.yml + docker-compose.server.yml → restart: unless-stopped)
   ├─ pendrive CAUDAL    (/mnt/caudal-usb/CaudalBackups)
   └─ /srv/caudal/nube ── rclone cada 15 min ──▶ Google Drive: CaudalServidor
```

- **Se entra con** `http://caudal:8080`. Ese nombre lo resuelve Tailscale (MagicDNS). En el iPhone: Safari → Compartir → «Añadir a pantalla de inicio».
- **Para administrar:** `ssh gerard@caudal`, solo con clave (la contraseña de SSH está desactivada).
- **Equipo:** placa MSI MS-7850 (H81, UEFI), Intel Core i3-4170, 8 GB de RAM y SSD Samsung 850 EVO de 250 GB. En reposo gasta unos 20–30 W, unos 2–3 € al mes.

### 10.2 Montaje paso a paso (para rehacerlo si hace falta)

**BIOS** (Supr al encender; F11, menú de arranque): *Settings → Advanced → Power Management Setup → «Restore after AC Power Loss» = Power On* (y *ErP Ready* = Disabled). Si la tecla no responde por el arranque rápido de Windows, desde Windows: `shutdown /r /fw /t 0`.

**Debian 13** (`netinst`, grabado con Rufus en GPT/UEFI, modo DD): instalación en modo texto, nombre de máquina `caudal`, root sin contraseña (el usuario `gerard` usa `sudo`), todo el disco en una partición y, en programas, **solo «Servidor SSH» y «Utilidades estándar»**. Si se instala el escritorio por error: `sudo systemctl set-default multi-user.target` y `sudo apt purge task-desktop task-gnome-desktop`.

**SSH con clave** (desde el PC), y después sin contraseña:
```bash
echo "PasswordAuthentication no" | sudo tee /etc/ssh/sshd_config.d/10-solo-claves.conf
sudo systemctl restart ssh
```

**Sistema:**
```bash
sudo apt install -y unattended-upgrades && sudo dpkg-reconfigure -plow unattended-upgrades
sudo systemctl mask sleep.target suspend.target hibernate.target hybrid-sleep.target
```
Docker Engine y el plugin de Compose, desde el repositorio oficial de Docker para Debian, más `git`. El usuario `gerard` va en el grupo `docker`.

**Tailscale:** `curl -fsSL https://tailscale.com/install.sh | sh` y `sudo tailscale up`. En la consola de Tailscale, **Disable key expiry** en la máquina `caudal`: si no, se desconecta a los 180 días.

**Repositorio** con una deploy key de solo lectura (`~/.ssh/caudal_deploy`, añadida en GitHub → Settings → Deploy keys, sin «Allow write access»), y `~/.ssh/config` con `Host github.com` → `IdentityFile ~/.ssh/caudal_deploy`. Clonado en `~/caudal`.

**Pendrive** `CAUDAL` (exFAT, una partición): `sudo mkfs.exfat -L CAUDAL /dev/sdX1`. En `/etc/fstab`:
```text
LABEL=CAUDAL  /mnt/caudal-usb  exfat  defaults,nofail,uid=10001,gid=10001,umask=0077,x-systemd.device-timeout=10s,x-systemd.before=docker.service  0  0
```
- `nofail` y el *timeout*: la torre arranca igualmente sin el pendrive.
- `uid=10001`: exFAT no guarda permisos, así que los archivos son del usuario `caudal` del contenedor.
- `x-systemd.before=docker.service`: se monta antes de que Docker arranque la app.

**Carpetas de backup**, con su marcador y del usuario de la app:
```bash
sudo mkdir -p /mnt/caudal-usb/CaudalBackups /srv/caudal/nube
sudo touch /mnt/caudal-usb/CaudalBackups/.caudal-backups /srv/caudal/nube/.caudal-backups
sudo chown -R 10001:10001 /srv/caudal && sudo chmod 700 /srv/caudal/nube
```

**`.env` de la torre:** se copia de `.env.example`, `chmod 600`, una `POSTGRES_PASSWORD` nueva (`openssl rand -hex 24`), la **misma `BACKUP_PASSWORD`** de siempre y el apartado «Servidor de casa»:
```text
COMPOSE_FILE=docker-compose.yml:docker-compose.server.yml
DEVICE_NAME=torre
USB_BACKUP_DIR=/mnt/caudal-usb/CaudalBackups
CLOUD_DIR=/srv/caudal/nube
```
Con `COMPOSE_FILE`, cualquier `docker compose …` en la torre carga los dos archivos, sin `-f`. Los scripts de `scripts/linux/` se niegan a seguir si falta.

**rclone** (`sudo apt install rclone`), configurado como root porque solo root puede leer `/srv/caudal/nube`:
- `sudo rclone config`: *remote* `gdrive`, tipo `drive`, permiso **`drive.file`** y autorización sin navegador. La torre da una línea `rclone authorize "drive" "…"` que se ejecuta en el PC con `rclone.exe`, se inicia sesión con la **cuenta de Google de Caudal** y el resultado se pega en la torre. El token se queda en `/root/.config/rclone/rclone.conf`.
- `sudo rclone mkdir gdrive:CaudalServidor`.

Temporizador `caudal-nube` (en `/etc/systemd/system/`):
```ini
# caudal-nube.service
[Unit]
Description=Caudal: copia los backups a Google Drive
After=network-online.target
Wants=network-online.target

[Service]
Type=oneshot
ExecStart=/usr/bin/rclone copy /srv/caudal/nube gdrive:CaudalServidor --exclude .caudal-backups --log-level INFO
```
```ini
# caudal-nube.timer
[Unit]
Description=Caudal: sube los backups a Google Drive cada 15 minutos

[Timer]
OnBootSec=5min
OnUnitActiveSec=15min

[Install]
WantedBy=timers.target
```
`sudo systemctl daemon-reload && sudo systemctl enable --now caudal-nube.timer`.

**Pasar los datos:** en el equipo de origen, `docker compose exec -T app python -m app.backup run`. Después, `scp` de la copia a la torre, comprobar su SHA-256 con `sha256sum`, `sudo install -o 10001 -g 10001 -m 600 <copia> /srv/caudal/nube/` y `bash scripts/linux/restaurar.sh`, eligiendo la copia **por su nombre**.

### 10.3 Uso y mantenimiento

| Para qué | Dónde | Comando |
|---|---|---|
| Usar Caudal | Cualquier dispositivo con Tailscale | `http://caudal:8080` |
| Entrar en la torre | PC o Mac | `ssh gerard@caudal` |
| Ver si todo va bien | Torre | `cd ~/caudal && bash scripts/linux/estado.sh` |
| Actualizar tras un `git push` | Torre | `bash scripts/linux/actualizar.sh` (backup → `git pull --ff-only` → build → arranca → comprueba) |
| Restaurar un backup | Torre | `bash scripts/linux/restaurar.sh` |
| Cambiar la contraseña de un usuario | Torre | `bash scripts/linux/restablecer.sh` |
| Ver los registros de la app | Torre | `docker compose logs app --tail 50` |
| Ver la última subida a Drive | Torre | `journalctl -u caudal-nube -n 30` |
| Ver qué hay en Drive | Torre | `sudo rclone ls gdrive:CaudalServidor` |
| Reiniciar la torre | PC o Mac | `ssh gerard@caudal "sudo reboot"` |

**Si se va la luz:** con «Restore after AC Power Loss», la torre arranca sola al volver la corriente. Docker arranca solo, y la app y la base también (`restart: unless-stopped`). PostgreSQL aguanta un apagón: al arrancar repasa su diario (WAL). Mientras el router esté apagado, no se puede entrar desde fuera.

**Lo que ya no se usa con los datos reales:** `Caudal.bat`, `Cerrar Caudal.bat` y sus equivalentes del Mac (siguen sirviendo para la instancia de desarrollo), el candado `caudal-sync.json` y `python -m app.sync`. Las instancias reales del PC (`C:\Users\gerar\Caudal`) y del Mac (`~/Caudal`) están paradas (`docker compose down`, sin `-v`). Se guardan unas semanas como red de seguridad.

### 10.4 R.7d · El Mac (hecho el 2026-12-02)

1. **Tailscale** (versión de la web, https://tailscale.com/download/mac), con la misma cuenta. En sus ajustes, **Launch at login**. Se comprueba con `tailscale status` (salen el Mac, `caudal`, el PC y el iPhone) y `tailscale ping caudal` (los primeros *pong* pueden ir por el relé DERP; en cuanto dice `via <ip>:<puerto>`, la conexión es directa).
2. **`http://caudal:8080` en el navegador.** En Chrome: ⋮ → *Enviar, guardar y compartir* → **Instalar página como aplicación…**, y en el Dock, clic derecho → *Opciones* → *Mantener en el Dock*. En Safari sería *Archivo → Añadir al Dock…*.
3. **Clave SSH.** La torre solo acepta claves, así que se le permite la contraseña **de forma temporal y solo por Tailscale**, se copia la clave y se vuelve a quitar:
   - **En la torre** (desde el PC, que ya tiene clave): un archivo `/etc/ssh/sshd_config.d/20-mac-temporal.conf` que permite la contraseña solo a las conexiones que llegan por Tailscale (un bloque `Match` con las direcciones de Tailscale, `100.64.0.0/10`, y `PasswordAuthentication yes` dentro). **Se añade al lado de `10-solo-claves.conf`, sin tocarlo.**
   - **En el Mac:**
     ```bash
     ssh-keygen -t ed25519 -C "mac-gerard"           # con frase (passphrase)
     cat > ~/.ssh/config <<'EOF'
     Host caudal
       HostName caudal
       User gerard
       IdentityFile ~/.ssh/id_ed25519
       AddKeysToAgent yes
       UseKeychain yes
     EOF
     chmod 600 ~/.ssh/config
     ssh-add --apple-use-keychain ~/.ssh/id_ed25519   # la frase queda en el Llavero
     ssh-copy-id -i ~/.ssh/id_ed25519.pub gerard@caudal   # pide la contraseña de la torre una vez
     ssh gerard@caudal "hostname"                    # entra sin contraseña → caudal
     ```
   - **Quitar el permiso temporal**, comprobando la configuración antes de reiniciar:
     ```bash
     ssh -t gerard@caudal 'sudo rm /etc/ssh/sshd_config.d/20-mac-temporal.conf && ls /etc/ssh/sshd_config.d/ && sudo sshd -t && sudo systemctl restart ssh'
     ```
     Tiene que quedar `10-solo-claves.conf`. Si no está, se vuelve a crear **antes** de dar el paso por bueno:
     ```bash
     ssh -t gerard@caudal 'echo "PasswordAuthentication no" | sudo tee /etc/ssh/sshd_config.d/10-solo-claves.conf && sudo sshd -t && sudo systemctl restart ssh'
     ```
   - **Comprobar:** `ssh -o PubkeyAuthentication=no gerard@caudal` tiene que contestar `Permission denied (publickey).` sin pedir contraseña. Si dice `(publickey,password)`, la torre acepta contraseña: falta `10-solo-claves.conf`.
4. **Retirar la instancia real del Mac:** en `~/Caudal`, `docker compose down` (**sin `-v`**). El volumen `caudal_pgdata` se conserva unas semanas (pendiente 13 de DISENO). A partir de aquí, `Caudal.command` solo sirve para la instancia de desarrollo, y `http://localhost:8080` en el Mac ya no responde.
5. **Comprobar la instancia de desarrollo:** en `~/Desktop/proyectos/caudal`, `docker compose up -d --build` → `http://localhost:8081` (`COMPOSE_PROJECT_NAME=caudal-dev`, datos inventados) funciona igual que antes.
6. La app de Google Drive del Mac baja sola `CaudalServidor`.

---

## 11. Apuntes para aprender (R.7)

- **Servidor «headless».** Un equipo sin pantalla ni teclado que se maneja solo por red (SSH). Sin escritorio, Debian arranca en `multi-user.target` (modo texto) en lugar de `graphical.target`, y gasta mucha menos memoria.
- **systemd: unidades, *targets* y temporizadores.** Todo lo que arranca Debian es una «unidad»: servicios (`.service`), montajes (`.mount`), temporizadores (`.timer`). `systemctl enable` hace que arranque con el sistema, y `mask` impide que arranque aunque alguien lo pida (así se bloquea la suspensión). Un `.timer` es el cron de systemd: `OnUnitActiveSec=15min` repite cada 15 minutos desde la última ejecución, y `journalctl -u` enseña lo que imprimió cada vez.
- **`/etc/fstab`.** La lista de discos que se montan al arrancar. `LABEL=` los busca por nombre y no por `sdb`, que puede cambiar. systemd convierte cada línea en una unidad `.mount`, y por eso entiende opciones como `x-systemd.before=`.
- **Permisos y uid en Docker.** Dentro del contenedor, la app corre como el usuario `caudal` (uid 10001). Los permisos de Linux van por número, no por nombre, así que las carpetas montadas tienen que ser del uid 10001 aunque en la torre no exista ningún usuario con ese nombre.
- **`restart: unless-stopped`.** Docker vuelve a arrancar el contenedor cuando arranca el propio Docker (por ejemplo, tras un reinicio), salvo que lo pararas tú con `docker compose stop` o `down`.
- **`COMPOSE_FILE`.** Compose lee del `.env` qué archivos cargar. Varios archivos se combinan: el segundo añade o sustituye claves del primero. Así la torre tiene `restart` sin que el Mac y el PC lo hereden.
- **WireGuard y Tailscale.** WireGuard es un protocolo de VPN moderno y pequeño. Tailscale lo usa para crear una red privada entre tus dispositivos: cada uno abre conexiones **hacia fuera** a un servidor de coordinación, que solo los presenta. Después hablan directamente, cifrado de extremo a extremo. Como nadie abre conexiones **hacia dentro**, no hay puertos abiertos que atacar desde internet. MagicDNS da a cada dispositivo un nombre (`caudal`).
- **Deploy key.** Una clave SSH ligada a **un solo repositorio**, y de solo lectura. Es lo mínimo que necesita un servidor para hacer `git pull`.
- **OAuth sin navegador (rclone).** La torre no tiene navegador para iniciar sesión en Google. `rclone authorize` hace el inicio de sesión en otro equipo y devuelve un token que se pega en la torre. Con el permiso `drive.file`, el token solo da acceso a los archivos que creó rclone.
- **`git pull --ff-only`.** Solo avanza si la rama local no tiene nada propio. En un servidor donde nunca se edita código, si falla es que algo raro pasa, y es mejor parar que mezclar.
- **Comprobar una copia con SHA-256.** `sha256sum` (Linux) y `Get-FileHash` (Windows) calculan la «huella» de un archivo. Si coincide en los dos lados, la copia llegó entera.
