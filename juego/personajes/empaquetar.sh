#!/bin/sh
# Junta el Motor de personajes y su taller en un solo archivo (juego/personajes/fh-personajes.js).
# Uso: ESBUILD=/ruta/a/esbuild sh juego/personajes/empaquetar.sh
set -e
cd "$(dirname "$0")"
${ESBUILD:-esbuild} entrada.js --bundle --minify --format=iife --target=es2021 --legal-comments=none --outfile=/tmp/fh-personajes.iife.js
{ printf '/* Generado por empaquetar.sh a partir de juego/personajes: no editar a mano. */\nglobalThis.FHPersonajesFuente=function(){\n'; cat /tmp/fh-personajes.iife.js; printf '};\n'; } > fh-personajes.js
