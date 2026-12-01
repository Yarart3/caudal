#!/bin/bash
# Cambia la contraseña de un usuario de Caudal (por si se olvida), lo desbloquea si estaba
# bloqueado por intentos fallidos y cierra sus sesiones abiertas.
# Uso: bash ~/caudal/scripts/linux/restablecer.sh
source "$(dirname "$0")/_comun.sh"

titulo "Restablecer la contraseña de un usuario de Caudal"
comprobar_env

echo
docker compose run --rm app python -m app.auth.reset
