#!/bin/bash
# Actualiza Caudal en el servidor de casa con lo último de GitHub:
#   1. backup (si la app está en marcha), por si la versión nueva trae una migración
#   2. git pull (solo avance rápido: nunca mezcla ni pisa cambios)
#   3. construye la imagen y arranca; al arrancar, la app aplica las migraciones pendientes
#   4. comprueba que responde y borra las imágenes viejas
# Uso: bash ~/caudal/scripts/linux/actualizar.sh
source "$(dirname "$0")/_comun.sh"

titulo "Actualizar Caudal"
comprobar_env

if app_en_marcha; then
  echo "  Haciendo un backup antes de actualizar…"
  if docker compose exec -T app python -m app.backup run; then
    ok "Backup hecho"
  else
    fallo "El backup no se ha podido hacer (mira el mensaje de arriba)"
    if ! confirmar "¿Actualizar igualmente, sin backup?"; then
      echo "  No se ha cambiado nada."
      exit 1
    fi
  fi
else
  aviso "Caudal no estaba en marcha: no se hace backup previo"
fi

antes="$(git rev-parse --short HEAD)"
echo "  Descargando la última versión…"
if ! git pull --ff-only; then
  fallo "git pull ha fallado: no se ha cambiado nada"
  echo "    Si dice que hay cambios locales, mira cuáles con: git status"
  exit 1
fi
despues="$(git rev-parse --short HEAD)"
if [ "$antes" = "$despues" ]; then
  ok "Ya estaba en la última versión ($despues)"
else
  ok "Código actualizado: $antes → $despues"
  git log --oneline "$antes..$despues"
fi

echo "  Construyendo la app (la primera vez tarda varios minutos)…"
if ! docker compose build app; then
  fallo "No se ha podido construir la app. Sigue en marcha la versión anterior."
  exit 1
fi

echo "  Arrancando…"
if ! docker compose up -d; then
  fallo "No se ha podido arrancar Caudal"
  exit 1
fi
if ! esperar_app; then
  echo "    Si una migración ha fallado, restaura el backup de antes con:"
  echo "    bash scripts/linux/restaurar.sh   (y vuelve al código anterior: git checkout $antes)"
  exit 1
fi

docker image prune -f >/dev/null 2>&1
ok "Caudal actualizado"
