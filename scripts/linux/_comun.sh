#!/bin/bash
# Funciones comunes de los scripts del servidor de casa (la torre con Debian). No se ejecuta
# solo: lo cargan los demás scripts de scripts/linux/. Se usan por SSH:
#   bash ~/caudal/scripts/linux/<script>.sh

# Raíz del proyecto (scripts/linux/ → ../..)
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT" || exit 1

titulo() { printf '\n\033[1m%s\033[0m\n\n' "$1"; }
ok() { printf '  \033[32m✓\033[0m %s\n' "$1"; }
aviso() { printf '  \033[33m!\033[0m %s\n' "$1"; }
fallo() { printf '  \033[31m✗\033[0m %s\n' "$1"; }

# Valor de una variable del .env, sin comillas. No se usa "source": el .env no es un script.
env_valor() {
  local nombre="$1" defecto="${2:-}" linea valor
  linea="$(grep -E "^${nombre}=" .env 2>/dev/null | tail -n 1)"
  valor="${linea#*=}"
  valor="${valor%$'\r'}"
  case "$valor" in
    \"*\") valor="${valor#\"}"; valor="${valor%\"}" ;;
    \'*\') valor="${valor#\'}"; valor="${valor%\'}" ;;
  esac
  [ -z "$valor" ] && valor="$defecto"
  printf '%s' "$valor"
}

# El .env tiene que existir y cargar docker-compose.server.yml; si no, Caudal no arrancaría
# solo después de un corte de luz.
comprobar_env() {
  if [ ! -f .env ]; then
    fallo "No existe el archivo .env en $ROOT"
    echo "    Cópialo de .env.example y rellénalo (apartado «Servidor de casa»)."
    exit 1
  fi
  case "$(env_valor COMPOSE_FILE)" in
    *docker-compose.server.yml*) ;;
    *)
      fallo "Falta COMPOSE_FILE=docker-compose.yml:docker-compose.server.yml en el .env"
      echo "    Sin él, Caudal no arranca solo al encender la torre."
      exit 1
      ;;
  esac
  if ! docker info >/dev/null 2>&1; then
    fallo "Docker no responde. Prueba con: sudo systemctl start docker"
    exit 1
  fi
}

url_app() { printf 'http://localhost:%s' "$(env_valor APP_PORT 8080)"; }

app_en_marcha() {
  [ -n "$(docker compose ps --status running -q app 2>/dev/null)" ]
}

# Espera a que la app responda en /api/health (hasta 3 minutos)
esperar_app() {
  local url
  url="$(url_app)/api/health"
  for _ in $(seq 1 90); do
    if curl -fsS "$url" >/dev/null 2>&1; then
      ok "Caudal responde en $(url_app)"
      return 0
    fi
    sleep 2
  done
  fallo "Caudal no responde en $url"
  echo "    Para ver qué pasa: docker compose logs app --tail 50"
  return 1
}

# Pregunta sí/no; por defecto, no
confirmar() {
  local respuesta
  read -r -p "  $1 (s/N): " respuesta || respuesta=""
  case "$respuesta" in
    s | S) return 0 ;;
    *) return 1 ;;
  esac
}
