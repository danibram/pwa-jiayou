#!/bin/sh
set -eu
umask 077
cd "$(dirname "$0")/../.."
work=.scratchpad/iberochino/segunda
mkdir -p "$work"
tmp=$(mktemp -d "$work/revision.XXXXXX")
ardia browse script --close --out "$tmp/aula.json" < scripts/iberochino/recorrer.js > "$tmp/ardia.log"
mv "$tmp/aula.json" "$work/completo.json"
node scripts/iberochino/analizar.mjs
