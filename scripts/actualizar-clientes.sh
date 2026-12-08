#!/usr/bin/env bash
# Actualiza todos los repos de cliente (topic "business-web-cliente") a la última versión
# de la plantilla dentro de su rango (^1.x), comprueba que compilan y sube el cambio.
# Uso: scripts/actualizar-clientes.sh            (todos)
#      scripts/actualizar-clientes.sh barber-hamza-web finca-nogales-web
set -euo pipefail
DUENO="${DUENO:-davher890}"
# Compatible con el bash 3.2 de macOS (sin mapfile).
if [ $# -gt 0 ]; then REPOS="$*"; else
  REPOS="$(gh repo list "$DUENO" --topic business-web-cliente --limit 200 --json name -q '.[].name' | tr '\n' ' ')"
fi
[ -z "$REPOS" ] && { echo "No hay repos con el topic business-web-cliente"; exit 0; }
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
for REPO in $REPOS; do
  echo "== $REPO"
  gh repo clone "$DUENO/$REPO" "$TMP/$REPO" -- -q
  cd "$TMP/$REPO"
  npm install --silent
  npm update business-web-template --silent
  if git diff --quiet package-lock.json; then echo "   ya estaba al día"; cd - >/dev/null; continue; fi
  VERSION="$(node -p "require('./node_modules/business-web-template/package.json').version")"
  if npm run build --silent >/dev/null 2>&1; then
    git commit -q -am "Actualizar plantilla a v$VERSION" && git push -q && echo "   actualizado a v$VERSION"
  else
    echo "   ⚠️  NO compila con v$VERSION: no se sube. Revísalo a mano."
  fi
  cd - >/dev/null
done
