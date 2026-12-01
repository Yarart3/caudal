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

# Los destinos solo valen si tienen el marcador .caudal-backups (DISENO §12). Las carpetas son
# del usuario de la app (uid 10001) y solo él entra: si este usuario no puede, se mira con sudo
# (puede pedir la contraseña de Debian).
tiene_marcador() {
  if [ -x "$1" ]; then
    [ -f "$1/.caudal-backups" ]
  else
    sudo test -f "$1/.caudal-backups"
  fi
}

destino() {
  local nombre="$1" dir="$2"
  if [ -z "$dir" ]; then
    aviso "$nombre: sin configurar en el .env"
  elif tiene_marcador "$dir"; then
    ok "$nombre: $dir"
  else
    fallo "$nombre: $dir no está disponible (¿conectado y montado?)"
  fi
}
destino "Pendrive" "$(env_valor USB_BACKUP_DIR)"
destino "Google Drive (carpeta local)" "$(env_valor CLOUD_DIR)"

# La subida a Google Drive la hace rclone con el temporizador caudal-nube (no la app): si falla,
# la app no lo nota, porque la carpeta local sí está bien.
if [ "$(systemctl show caudal-nube.service -p LoadState --value)" != "loaded" ]; then
  aviso "Subida a Google Drive: sin configurar (temporizador caudal-nube)"
else
  resultado="$(systemctl show caudal-nube.service -p Result --value)"
  cuando="$(systemctl show caudal-nube.service -p ExecMainExitTimestamp --value)"
  if [ -z "$cuando" ]; then
    aviso "Subida a Google Drive: todavía no se ha hecho ninguna"
  elif [ "$resultado" = "success" ]; then
    ok "Subida a Google Drive: la última fue bien ($cuando)"
  else
    fallo "Subida a Google Drive: la última falló ($cuando). Mira: journalctl -u caudal-nube -n 30"
  fi
fi

if app_en_marcha; then
  echo
  echo "  Últimos backups:"
  # La lista va de la más reciente a la más antigua
  docker compose exec -T app python -m app.backup list 2>/dev/null | head -n 8
fi

echo
df -h / | awk 'NR == 2 { print "  Disco: " $4 " libres de " $2 }'
