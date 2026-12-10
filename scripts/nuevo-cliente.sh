#!/usr/bin/env bash
# Crea el repo privado de un cliente nuevo: solo datos + dependencia de la plantilla.
# Uso: scripts/nuevo-cliente.sh peluqueria-lola-web ["Peluquería Lola"]
set -euo pipefail
NOMBRE="${1:?Uso: $0 <nombre-repo> [\"Nombre del comercio\"]}"
COMERCIO="${2:-$NOMBRE}"
PLANTILLA="$(cd "$(dirname "$0")/.." && pwd)"
DESTINO="$(dirname "$PLANTILLA")/$NOMBRE"
[ -e "$DESTINO" ] && { echo "Ya existe $DESTINO"; exit 1; }

mkdir -p "$DESTINO/src" "$DESTINO/public"
cp -R "$PLANTILLA/starter/." "$DESTINO/"
cp -R "$PLANTILLA/src/data" "$DESTINO/src/"            # datos de ejemplo para editar
cp -R "$PLANTILLA/public/fotos" "$PLANTILLA/public/fuentes" "$DESTINO/public/"  # fotos de marcador y fuentes de la demo
sed -i '' "s/NOMBRE-CLIENTE/$NOMBRE/" "$DESTINO/package.json"
sed -i '' "s/NOMBRE-COMERCIO/$COMERCIO/" "$DESTINO/README.md"
# Los datos de ejemplo no deben llevar las claves de la demo
python3 - "$DESTINO/src/data/negocio.json" <<'PY'
import json, sys
p = sys.argv[1]; d = json.load(open(p))
d['web']['url'] = 'https://CAMBIAR.pages.dev'; d['web']['muestra'] = True
d['formulario']['web3formsKey'] = ''; d['analytics']['cloudflareToken'] = ''
json.dump(d, open(p, 'w'), indent=2, ensure_ascii=False); open(p, 'a').write('\n')
PY

cd "$DESTINO"
npm install --silent
git init -q -b main && git add -A && git commit -q -m "Web de $COMERCIO (datos iniciales)"
gh repo create "$NOMBRE" --private --source . --remote origin --push
gh repo edit "$NOMBRE" --add-topic business-web-cliente
echo "Listo: $DESTINO. Edita src/data/negocio.json y public/fotos/, y crea su proyecto en Cloudflare Pages."
