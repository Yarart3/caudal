#!/bin/bash
# Resumen del servidor de casa: si Caudal está en marcha, la versión del código, los destinos de
# los backups (pendrive y carpeta de Google Drive), los últimos backups y el espacio libre.
# Uso: bash ~/caudal/scripts/linux/estado.sh
source "$(dirname "$0")/_comun.sh"

titulo "Estado de Caudal"
comprobar_env

echo "  Código: $(git log --oneline -1)"
if app_en_marcha && curl -fsS "$(url_app)/api/health" >/dev/null 2>&1; then
  ok "Caudal en marcha en $(url_app)"
else
  fallo "Caudal no está en marcha. Para arrancarlo: docker compose up -d"
fi

# Los destinos solo valen si tienen el marcador .caudal-backups (DISENO §12)
destino() {
  local nombre="$1" dir="$2"
  if [ -z "$dir" ]; then
    aviso "$nombre: sin configurar en el .env"
  elif [ -f "$dir/.caudal-backups" ]; then
    ok "$nombre: $dir"
  else
    fallo "$nombre: $dir no está disponible (¿conectado y montado?)"
  fi
}
destino "Pendrive" "$(env_valor USB_BACKUP_DIR)"
destino "Google Drive (carpeta local)" "$(env_valor CLOUD_DIR)"

if app_en_marcha; then
  echo
  echo "  Últimos backups:"
  docker compose exec -T app python -m app.backup list 2>/dev/null | tail -n 8
fi

echo
df -h / | awk 'NR == 2 { print "  Disco: " $4 " libres de " $2 }'
