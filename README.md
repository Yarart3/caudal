# Caudal

**Tus finanzas personales y familiares en un solo panel: patrimonio, movimientos e inversiones.**
Funciona en tu propio ordenador, con usuario y contraseña, sin publicar nada en internet y con copias de seguridad cifradas automáticas.

> 🚧 **Estado: Fase 3 terminada; Fase R en curso.** Desde el 2026-12-02, la instancia real funciona en un **servidor en casa** (una torre vieja con Debian) y se usa desde el PC, el Mac y el móvil, también fuera de casa, por **Tailscale**. Los backups reales ya funcionan; falta cargar todos los datos reales. Además de importar y categorizar los extractos de imagin y Wise, presupuestos, avisos, recurrentes y copias cifradas, Caudal lleva tus **inversiones** (operaciones a mano o con plantilla, **precios automáticos**, FIFO, plusvalías, TIR, rentabilidad por año, peor caída y comparativa con un indexado) y la pestaña **Patrimonio** suma liquidez + inversiones. La Fase 5 está terminada: notas y etiquetas, deshacer importación, exportar a Excel e imprimir, tema oscuro, «solo largo plazo», **sugerencias de categoría** que aprenden de lo que ya has categorizado, **previsión del gasto** del mes siguiente y ganancias realizadas por año (en la API; la tarjeta se quitó en la R.6e). La Fase 4 (los padres) está en pausa hasta terminar la R.

![Pestaña Patrimonio (maqueta con datos inventados)](docs/capturas/01_patrimonio.png)

---

## Índice

- [Qué es](#qué-es)
- [Funciones](#funciones)
- [Lenguajes y tecnologías](#lenguajes-y-tecnologías)
- [Cómo funciona en casa](#cómo-funciona-en-casa)
- [Instalación](#instalación)
- [Trabajar desde varios ordenadores](#trabajar-desde-varios-ordenadores)
- [Uso diario](#uso-diario)
- [Copias de seguridad](#copias-de-seguridad)
- [Privacidad y seguridad](#privacidad-y-seguridad)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Roadmap](#roadmap)
- [Documentación](#documentación)
- [Créditos](#créditos)
- [Aviso](#aviso)

---

## Qué es

Caudal reúne en una sola app todo el dinero de una familia:

- **Cuentas del día a día** (imagin, Wise, CaixaBank, Sabadell…): se **importan los extractos** del banco y la app detecta sola qué es gasto y qué es ingreso, los **categoriza** y aprende de tus correcciones.
- **Inversiones** (Trade Republic, Scalable Capital…): ETFs, acciones, cripto y fondos. Las compras y ventas **se apuntan a mano** en un formulario rápido, y los **precios se actualizan solos**, con plusvalías, rentabilidad real (TIR) y comparativa con un indexado.
- **Patrimonio:** la suma de todo y cómo evoluciona mes a mes.

Cada usuario (por ejemplo, *Gerard* y *Padres*) entra con su contraseña y **solo ve lo suyo**.

## Funciones

| Acceso | Patrimonio | Movimientos | Inversiones |
|---|---|---|---|
| ![Acceso](docs/capturas/00_acceso.png) | ![Patrimonio](docs/capturas/01_patrimonio.png) | ![Movimientos](docs/capturas/02_movimientos.png) | ![Inversiones](docs/capturas/03_inversiones.png) |

**1. Patrimonio (portada)**
- Patrimonio neto, liquidez, inversiones y ahorro del mes.
- Evolución a 12 meses (inversiones + liquidez), patrimonio por entidad y reparto por tipo de activo.
- Objetivo de patrimonio con hitos.

**2. Movimientos**
- Importar extractos en Excel, tal cual los da el banco, **sin duplicados**, aunque se importe dos veces lo mismo.
- Categorización automática por reglas y pantalla para revisar lo dudoso (por ejemplo, los Bizum).
- Detección de **transferencias entre tus propias cuentas**, para que no cuenten como gasto.
- Ingresos vs gastos, gasto por categoría y **selector de mes**.
- Presupuestos por categoría (OK / Al límite / Superado), avisos y pagos recurrentes detectados automáticamente.
- Alta, edición y borrado de movimientos a mano, con **notas y etiquetas**.
- **Deshacer una importación** entera si te equivocas de archivo o de cuenta.
- **Exportar a Excel** los movimientos filtrados.

**3. Inversiones**
- Posiciones con precio actual, plusvalía y peso en la cartera.
- Cálculo **FIFO** (como Hacienda), **TIR**, rentabilidad por año y peor caída.
- "¿Y si todo fuera a un indexado?" con tus mismas aportaciones.
- Aportaciones mes a mes y racha, comisiones anuales (TER) y dividendos.
- Precios con su etiqueta (~15 min, cierre, a mano o desactualizado) y botón para actualizarlos.
- Filtro **«Solo largo plazo»**.

**Además:** usuarios con contraseña, copias de seguridad cifradas en el pendrive y en Google Drive, funcionamiento en Windows y Mac, **tema oscuro** e **«Imprimir / PDF»** de cada pestaña.

## Lenguajes y tecnologías

| Parte | Lenguaje | Tecnologías |
|---|---|---|
| **Backend** (lógica, importadores, cálculos, API) | **Python 3.12** | FastAPI, SQLAlchemy 2, Alembic, Pydantic, openpyxl, argon2-cffi, httpx, cryptography, pytest, ruff, uv |
| **Frontend** (la web que ves) | **TypeScript** | React, React Router, Vite, ESLint + Prettier; gráficos en CSS como la maqueta |
| **Base de datos** | **SQL** | PostgreSQL 16 |
| **Puesta en marcha** | YAML + scripts | Docker Compose; accesos directos `.bat` + PowerShell (Windows) y `.command` (Mac) |

**Por qué estos:**
- **Python** es el mejor lenguaje para leer Excel/CSV de bancos y hacer cálculos financieros. Con `Decimal`, el dinero se calcula sin errores de redondeo.
- **TypeScript + React** permite hacer el panel con gráficos interactivos como el de la maqueta. TypeScript avisa de errores antes de ejecutar.
- **PostgreSQL** es una base de datos robusta, con tipos exactos para el dinero (`NUMERIC`) y copias de seguridad fáciles.
- **Docker** hace que todo funcione igual en Windows y en Mac con un doble clic.

## Cómo funciona en casa

```text
  Móvil · Mac · PC  ──(Tailscale, red privada cifrada)──▶  http://caudal:8080
                                   │
             ┌─────────────────────┴─────────────────────┐
             │ app (Python + web)  ◀──▶  base de datos   │   ← en la torre de casa (Debian)
             └─────────────────────┬─────────────────────┘
                                   │ copias cifradas
                pendrive CAUDAL  +  Google Drive (rclone)
```

- **Siempre en marcha:** la torre está encendida y Caudal arranca solo con ella, también después de un corte de luz.
- Desde cualquier dispositivo con **Tailscale**, en casa o fuera: `http://caudal:8080`.
- **Nunca** se expone a internet: Tailscale no abre puertos en el router y solo ven la torre los dispositivos de tu cuenta.
- La administración se hace por SSH (`ssh gerard@caudal`) con los scripts de `scripts/linux/`. Cómo se montó, en [`docs/fases/FASE_R.md`](docs/fases/FASE_R.md), sección 10.
- En el Mac y en el PC, Caudal se abre con doble clic en «Caudal» **solo para desarrollar**, con datos inventados.

## Instalación

### Arrancar la app (desde la Fase 1a)

Solo hace falta **Docker Desktop**: Python, Node y PostgreSQL van dentro de los contenedores.

```bash
git clone https://github.com/Yarart3/caudal.git
cd caudal
cp .env.example .env          # y cambia POSTGRES_PASSWORD por una contraseña aleatoria
docker compose up -d --build --wait
```

Abre **http://localhost:8080**. La primera vez aparece el **asistente** para crear `gerard` y `padres` con sus contraseñas. La API, con su documentación interactiva, está en http://localhost:8080/api/docs.

| Para qué | Comando |
|---|---|
| Parar (los datos se conservan) | `docker compose down` |
| Tests y lint del backend | `docker compose run --rm tests` · `docker compose run --rm tests ruff check .` |
| Lint y build del frontend | `docker compose run --rm web` |
| Frontend en vivo mientras se desarrolla | `docker compose --profile dev up -d vite` → http://localhost:5173 |

### Instalación definitiva

1. Instalar **Docker Desktop** y desactivar *"Start Docker Desktop when you sign in"*.
2. Descargar o clonar este repositorio.
3. Copiar `.env.example` a `.env` y rellenar:
   - `POSTGRES_PASSWORD`: una contraseña aleatoria (el comando está en el propio archivo).
   - `BACKUP_PASSWORD`: la contraseña de las copias, **distinta** de las de inicio de sesión y **apuntada en papel** (si se pierde, las copias no se pueden abrir). Solo letras sin acentos, números y guiones.
   - `CLOUD_DIR`: la carpeta `CaudalBackups` de Google Drive (modo «Replicar archivos»), entre comillas. En un equipo de desarrollo, una carpeta aparte (`CaudalBackupsDev`), nunca la real.
   - `USB_LABEL`: el nombre del pendrive (`Gerard`).
   - `USB_FOLDER`: la carpeta dentro del pendrive (`CaudalBackups`; en desarrollo, `CaudalBackupsDev`).
   - `DEVICE_NAME`: qué equipo es (`mac` o `pc`). Va en el candado de sincronización.
   - En un equipo de desarrollo, además: `COMPOSE_PROJECT_NAME=caudal-dev` y `APP_PORT=8081`, para que no se mezcle con la instancia real.
4. `docker compose build` (y otra vez después de cada `git pull` que cambie el código).
5. Doble clic en **`scripts/windows/Caudal.bat`** (en Mac, `scripts/mac/Caudal.command`; la primera vez, clic derecho → **Abrir**).
6. La primera vez, un asistente crea los usuarios y sus contraseñas.

| Acceso directo (`scripts/windows/*.bat` · `scripts/mac/*.command`) | Qué hace |
|---|---|
| **Caudal** | Abre Docker Desktop si hace falta, busca el pendrive por su nombre, trae la última versión del otro equipo (Google Drive), arranca la app y abre el navegador |
| **Cerrar Caudal** | Hace la copia final y la deja como la última versión para el otro equipo, para la app y, si quieres, cierra Docker Desktop |
| **Restaurar backup** | Elige una copia (del pendrive o de Google Drive), pide la contraseña y la restaura. Antes guarda una copia de lo que hay |
| **Restablecer contraseña** | Cambia la contraseña de un usuario y lo desbloquea |

> Cierra siempre con **Cerrar Caudal** antes de cerrar Docker Desktop. Si Docker se cierra con la app abierta, un contenedor puede quedar dañado (`RWLayer … unexpectedly nil`): se arregla con `docker compose down` (**sin** `-v`) y volviendo a abrir. Los datos están en el volumen `pgdata` y no se pierden.

## Trabajar desde varios ordenadores

El código se desarrolla en varios equipos (MacBook Air, portátil con Windows y PC de casa) y se sincroniza **solo con Git a través de GitHub**. Hay que tener claras tres cosas:

- **Git solo lleva el código y la documentación.** Los datos de la app (la base de datos, en el volumen de Docker) y el archivo `.env` **no viajan con Git**, y nunca deben subirse.
- **Desde el 2026-12-02, la instancia real está en la torre de casa** (`http://caudal:8080`, por Tailscale). Todos los equipos ven la misma base, así que no hay nada que sincronizar. Del 2026-11-05 al 2026-12-01 hubo una instancia real en el Mac y otra en el PC, sincronizadas por los backups. Para desarrollar se usa una instancia aparte con los ejemplos inventados de `samples/`.
- **Regla de oro:** antes de empezar, `git pull`; al terminar, `git commit` + `git push`. Así nunca hay dos equipos con cambios distintos sin subir.
- **En el Mac y en el PC, solo desarrollo** (`caudal-dev`, puerto 8081, carpetas `CaudalBackupsDev`). Sus antiguas instancias reales (`~/Caudal` y `C:\Users\gerar\Caudal`) están paradas y se guardan unas semanas como red de seguridad. Para que la torre tenga lo último después de un `git push`: `ssh gerard@caudal`, luego `cd ~/caudal` y `bash scripts/linux/actualizar.sh`.

Los comandos son para **PowerShell** (Windows). En Mac, los comandos de Git son los mismos en la app Terminal, y la preparación del equipo está en la sección 16.1 de `docs/DISENO.md`.

### Caso 1: equipo nuevo (primera vez)

**1. Prepara Docker** (solo en Windows; en Mac, ver la sección 16.1 de `docs/DISENO.md`):
1. Comprueba la virtualización: Administrador de tareas → **Rendimiento** → **CPU** → *Virtualización: Habilitada*. Si está deshabilitada, actívala en la BIOS.
2. En PowerShell **como administrador** (cada comando puede tardar varios minutos):
   ```powershell
   dism.exe /online /enable-feature /featurename:Microsoft-Windows-Subsystem-Linux /all /norestart
   dism.exe /online /enable-feature /featurename:VirtualMachinePlatform /all /norestart
   bcdedit /set hypervisorlaunchtype auto
   wsl --install --no-distribution
   wsl --update
   ```
3. Limita la memoria de WSL (si el PC tiene 8 GB de RAM, usa `memory=3GB`):
   ```powershell
   Set-Content -Path "$env:USERPROFILE\.wslconfig" -Value "[wsl2]","memory=4GB" -Encoding ascii
   ```
4. **Reinicia** el PC (Reiniciar, no Apagar).
5. Instala Docker Desktop:
   ```powershell
   winget install -e --id Docker.DockerDesktop
   ```
6. En Docker Desktop, **Settings → General**: marca *Use the WSL 2 based engine*, desmarca *Start Docker Desktop when you sign in to your computer* y pulsa **Apply & restart**.
7. Comprueba que funciona (debe salir "Hello from Docker!" y unos 4.000.000.000 bytes):
   ```powershell
   docker run hello-world
   docker info --format "{{.MemTotal}}"
   ```

**2. Instala y configura Git y VS Code**
```powershell
winget install -e --id Git.Git
winget install -e --id Microsoft.VisualStudioCode
```
Cierra PowerShell, ábrelo de nuevo y configura Git (pon tu nombre y tu email):
```powershell
git config --global user.name "TU_NOMBRE"
git config --global user.email "TU_EMAIL"
git config --global init.defaultBranch main
git config --global core.autocrlf true
git config --global pull.rebase true
```
`pull.rebase true` hace que `git pull` coloque tus commits locales encima de los de GitHub, en lugar de crear commits de "merge" innecesarios.

Instala las extensiones de VS Code:
```powershell
code --install-extension ms-python.python
code --install-extension ms-python.vscode-pylance
code --install-extension charliermarsh.ruff
code --install-extension dbaeumer.vscode-eslint
code --install-extension esbenp.prettier-vscode
code --install-extension ms-azuretools.vscode-docker
```

**3. Clona el repositorio** en tu carpeta de usuario (`C:\Users\<tu usuario>\Proyectos\caudal`; en Mac, `~/Proyectos/caudal`). Así está en la misma ruta en todos los equipos y **fuera de OneDrive**: no lo pongas en Documentos ni en el Escritorio **si se sincronizan con OneDrive** (darían conflictos con `node_modules` y los entornos de Python). Para saberlo: `(Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders').Desktop`; si sale una ruta de OneDrive, el Escritorio se sincroniza. En el PC de casa no se sincroniza, y el desarrollo está en `Desktop\proyectos\caudal`. Hazlo en un PowerShell **normal**, no de administrador:
```powershell
mkdir $env:USERPROFILE\Proyectos -Force
cd $env:USERPROFILE\Proyectos
git clone https://github.com/Yarart3/Caudal.git caudal
cd caudal
code .
```
La primera vez que hagas `git clone` o `git push`, se abre una ventana para iniciar sesión en GitHub.

**4. Crea el `.env` de este equipo** *(a partir de la Fase 1a)*:
```powershell
Copy-Item .env.example .env
```
Rellénalo con las rutas de **este** equipo. El `.env` lleva contraseñas: **no se sube a Git** (está en `.gitignore`) ni se envía por correo o chat.

### Caso 2: equipo que ya tenía el proyecto, pero está atrasado

**1. Mira si tienes cambios sin guardar en este equipo:**
```powershell
cd $env:USERPROFILE\Proyectos\caudal
git status
```

**2. Según lo que diga:**

- **"nothing to commit, working tree clean":** no hay cambios locales. Descarga lo nuevo:
  ```powershell
  git pull
  ```
- **Aparecen archivos modificados** y **quieres conservarlos:** guárdalos en un commit y después descarga lo nuevo:
  ```powershell
  git add -A
  git commit -m "describe aquí el cambio"
  git pull
  git push
  ```
- **Aparecen archivos modificados** y **no los quieres** (pruebas que no sirven). ⚠️ Esto **borra** esos cambios para siempre:
  ```powershell
  git restore .
  git clean -fd
  git pull
  ```
  `git clean -fd` borra los archivos nuevos que no están en Git. `.env`, `node_modules` y similares están en `.gitignore` y no se tocan.

**3. Si `git pull` dice `CONFLICT`:** el mismo archivo se cambió en dos equipos. **No toques nada más**: pega la salida de `git status` en Claude y lo resolvemos. Para volver a como estabas antes del `pull`:
```powershell
git rebase --abort
```

**4. Comprueba que estás al día:**
```powershell
git log --oneline -5
```
El último commit tiene que coincidir con el que aparece en GitHub.

**5. Actualiza la app** *(a partir de la Fase 1a)*. Si han cambiado dependencias, el `Dockerfile` o la base de datos, reconstruye los contenedores:
```powershell
docker compose up -d --build
```
Mira también si `.env.example` tiene variables nuevas y añádelas a tu `.env`:
```powershell
git diff ORIG_HEAD HEAD -- .env.example
```

### Antes de dejar un equipo

Sube siempre lo que hayas hecho, aunque esté a medias:
```powershell
git status
git add -A
git commit -m "describe aquí el cambio"
git push
```
Si `git push` dice `rejected`, es que otro equipo subió algo antes: haz `git pull` y vuelve a hacer `git push`.

**Comprueba** que `git status` dice **"Your branch is up to date with 'origin/main'"** y **"nothing to commit"**. Si es así, puedes cambiar de equipo sin perder nada. Si dejas algo a medias, usa un mensaje que empiece por `wip:` (por ejemplo, `wip: phase 1b step 2 (unfinished)`).

En Windows, los bloques de comandos con `cat > archivo <<'EOF'` se pegan en **Git Bash** (terminal de VS Code → flecha **˅** → *Git Bash*), no en PowerShell. Los finales de línea los fija `.gitattributes` (`LF` en todo salvo `.bat` y `.cmd`).

### Qué es de cada equipo y qué se comparte

| Se comparte por Git | Es de cada equipo (no va a Git) |
|---|---|
| Código, documentación, `samples/` inventados, `.env.example` | `.env`, `.wslconfig`, Docker Desktop, la base de datos (volumen `pgdata`), `node_modules` y entornos de Python |

## Uso diario

1. Abre **`http://caudal:8080`** (con Tailscale activado; en el móvil, mejor desde el icono de la pantalla de inicio) → eliges tu usuario → contraseña.
2. **Movimientos → Importar extracto:** eliges la cuenta y arrastras el Excel del banco. Si alguna fila no se puede leer, te la enseña y la apuntas a mano.
3. **Movimientos → Revisar:** eliges la categoría de lo que ninguna regla conoce y, si quieres, **«¿Aplicar siempre?»** crea la regla para las próximas veces. Las reglas se editan en **Ajustes**.
4. **Inversiones:** la primera vez, añade tu cuenta de broker y tus productos (por ISIN o con su símbolo de Xetra, por ejemplo `SXR8.DE`). Después apuntas cada compra o venta en **+ Añadir compra / venta** (puedes duplicar una anterior); los precios se actualizan solos. El historial antiguo se puede cargar de golpe con la plantilla de Excel (**Importar historial**).
5. Al terminar no hay que hacer nada: la torre sigue encendida y las copias se hacen solas.

## Copias de seguridad

- **Automáticas:** después de cada importación, cada hora si hubo cambios, al cerrar y al abrir si la última tiene más de una semana. También a mano: **Ajustes → Copias de seguridad → Hacer copia ahora**.
- **En dos sitios:** el pendrive `CAUDAL`, conectado a la torre, y Google Drive (rclone sube las copias cada 15 minutos a la carpeta `CaudalServidor`). Si uno falla, se guarda en el otro.
- **Cifradas** (AES-256-GCM, clave derivada con scrypt) con una contraseña propia. Se guardan las 30 últimas en cada sitio.
- **Indicador** en la cabecera: «Último backup: hoy 18:42 · Pendrive ✓ · Google Drive ✓». En rojo, lo que necesita atención.
- **Restaurar:** en la torre, `bash scripts/linux/restaurar.sh` (en el Mac y el PC, el script *Restaurar backup*). Sirve también para pasar a otro ordenador.
- **Comprobar que todo va bien:** en la torre, `bash scripts/linux/estado.sh` (app, pendrive, carpeta de Drive, última subida a Drive y últimas copias).
- **Entre el Mac y el PC (hasta el 2026-12-01):** al cerrar en uno y abrir en el otro, se restauraba sola la última versión. El código sigue ahí, pero con la torre ya no se usa.
- **En Windows**, Docker no ve el pendrive: la app guarda sus copias en `backups\pendrive` y los scripts las llevan al pendrive al abrir y al cerrar.

Desde la terminal: `docker compose exec app python -m app.backup run` (copia ahora) y `docker compose exec app python -m app.backup list` (copias disponibles).

## Privacidad y seguridad

- Los datos **no salen de casa**, salvo las copias **cifradas**. Desde fuera solo se entra por Tailscale.
- Contraseñas con **Argon2**, sesión que caduca a los 30 minutos y bloqueo tras 5 intentos fallidos.
- Cada usuario **solo puede ver sus datos**. Lo comprueba el servidor, no solo la pantalla.
- **No se guardan** IBAN, números de tarjeta ni titulares, ni el archivo original del extracto.
- Para los precios solo se consulta el identificador del producto (ISIN o ticker), nunca cantidades.
- **Nunca** se suben datos reales al repositorio: los ejemplos de `samples/` son inventados.

## Estructura del proyecto

```text
caudal/
├── README.md                       ← este archivo
├── CLAUDE.md                       ← cómo trabaja Claude, fase a fase
├── CHANGELOG.md                    ← qué cambia en cada fase
├── INSTRUCCIONES_PROYECTO_CLAUDE.md← cómo montar el proyecto en Claude
├── docs/
│   ├── DISENO.md                   ← decisiones, modelo de datos y roadmap detallado
│   ├── fases/                      ← qué se hizo en cada fase, cómo y apuntes
│   └── capturas/
├── maqueta/caudal-maqueta.html     ← diseño de referencia (datos inventados)
├── backend/                        ← Python (FastAPI), con alembic/ y tests/
├── frontend/                       ← TypeScript (React + Vite)
├── scripts/windows · scripts/mac   ← accesos directos (abrir, cerrar, restaurar, contraseña)
├── scripts/linux                   ← la torre, por SSH (actualizar, restaurar, contraseña, estado)
├── samples/                        ← extractos de ejemplo INVENTADOS
├── docker-compose.yml · docker-compose.server.yml (solo la torre) · .env.example · .gitignore · .gitattributes
```

## Roadmap

| Fase | Contenido | Estado |
|---|---|---|
| 0 | Preparar el entorno (Docker, Git, pendrive, OneDrive, ejemplos) | ✅ |
| 1a | Base del proyecto + inicio de sesión | ✅ |
| 1b | Importadores de imagin y Wise | ✅ |
| 1c | Categorización + pestañas Movimientos y Patrimonio | ✅ |
| 1d | Backups + accesos directos | ✅ |
| 2 | Presupuestos, avisos, recurrentes, objetivos | ✅ |
| 3 | Patrimonio e inversiones (alta manual, precios, FIFO, TIR) | ✅ |
| R | Puesta en marcha: uso real, desde el 2026-12-02 en un servidor en casa con acceso por Tailscale | ⏳ |
| 4 | Los padres: CaixaBank, Sabadell, asistente genérico, gestión de usuarios (hecha la gestión de usuarios; en pausa) | ⏳ |
| 5 | Extras: notas, etiquetas, deshacer importación, exportar, tema oscuro, largo plazo, sugerencias de categoría, previsión del gasto, ganancias por año (multidivisa, aplazada) | ✅ |
| 6 | Migración a Mac | ⬜ |
| 7 | (Opcional) Versión demo para el CV | ⬜ |

✅ hecha · ⏳ en curso · ⬜ pendiente. El detalle de cada fase está en [`docs/DISENO.md`](docs/DISENO.md#15-roadmap-por-fases) y [`CLAUDE.md`](CLAUDE.md).

## Documentación

- [`docs/DISENO.md`](docs/DISENO.md): **fuente de verdad**. Decisiones, cuentas y formatos de los bancos, modelo de datos, lógica, backups, seguridad y roadmap.
- [`CLAUDE.md`](CLAUDE.md): cómo debe trabajar Claude cada fase, de la 0 al final.
- [`docs/fases/`](docs/fases/): resumen de cada fase terminada, con los comandos y apuntes para aprender ([Fase 0](docs/fases/FASE_0.md), [Fase 1a](docs/fases/FASE_1a.md), [Fase 1b](docs/fases/FASE_1b.md), [Fase 1c](docs/fases/FASE_1c.md), [Fase 1d](docs/fases/FASE_1d.md), [Fase 2](docs/fases/FASE_2.md), [Fase 3](docs/fases/FASE_3.md), [Fase R](docs/fases/FASE_R.md), en curso; [Fase 5](docs/fases/FASE_5.md)).
- [`INSTRUCCIONES_PROYECTO_CLAUDE.md`](INSTRUCCIONES_PROYECTO_CLAUDE.md): cómo montar el proyecto en Claude.
- [`maqueta/caudal-maqueta.html`](maqueta/caudal-maqueta.html): diseño de referencia (se abre con doble clic).

## Créditos

- La parte de inversiones se inspira en **[RUMBO](https://github.com/danidm98/rumbo)** de Dani Dominguez Quant (licencia MIT). No se ha copiado código suyo; si algún día se reutiliza, se mantendrá su aviso de copyright.
- Precios: Yahoo Finance (servicio gratuito y no oficial). Morningstar y CoinGecko, si hacen falta más adelante.

## Aviso

Caudal es una herramienta **de uso personal e informativo**. **No es asesoramiento financiero** ni recomienda comprar o vender nada. Los precios vienen de servicios gratuitos y pueden tener errores o retrasos.

*Uso personal. Todos los derechos reservados por ahora; si se publica (Fase 7), se elegirá una licencia.*
