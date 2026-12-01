#!/bin/bash
# Restaura un backup de Caudal en el servidor de casa (DISENO §12): para la app, deja elegir el
# archivo (pendrive, carpeta de Google Drive y conflictos/), pide la contraseña de los backups y
# lo restaura sobre una base vacía. Antes hace una copia de lo actual. Después vuelve a arrancar.
# Uso: bash ~/caudal/scripts/linux/restaurar.sh
source "$(dirname "$0")/_comun.sh"

titulo "Restaurar un backup de Caudal"
comprobar_env

if app_en_marcha; then
  echo "  Parando la app mientras se restaura…"
  docker compose stop app >/dev/null
fi

echo
docker compose run --rm app python -m app.backup restore
codigo=$?
echo

echo "  Arrancando Caudal…"
if docker compose up -d && esperar_app; then
  :
else
  fallo "Caudal no ha arrancado después de restaurar"
  codigo=1
fi

case "$codigo" in
  0) ok "Restauración terminada. Comprueba en Caudal que los datos son los que esperabas." ;;
  2) aviso "No se ha restaurado nada." ;;
  *) fallo "La restauración ha fallado (mira el mensaje de arriba)." ;;
esac
exit "$codigo"
