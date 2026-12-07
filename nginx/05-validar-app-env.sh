#!/bin/sh
# Corre en el entrypoint oficial de nginx antes de resolver la plantilla (20-envsubst...).
# Si APP_ENV falta o no es válido, el contenedor no arranca: es preferible a servir
# un /config.json con un ambiente equivocado.
set -eu

case "${APP_ENV:-}" in
  local | pruebas | prod) ;;
  *)
    echo "$0: APP_ENV tiene que ser local, pruebas o prod (recibió '${APP_ENV:-}')." >&2
    exit 1
    ;;
esac

if [ -z "${BACKEND_UPSTREAM:-}" ]; then
  echo "$0: BACKEND_UPSTREAM está vacío (por defecto es http://backend:3000)." >&2
  exit 1
fi
