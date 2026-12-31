#!/usr/bin/env bash
# Tubería completa del vigilante. Uso: run.sh <python del venv con bpy, scikit-image, scipy, trimesh, embreex, rtree, pillow> <carpeta de trabajo>
set -e; cd "$(dirname "$0")"; PY=$1; W=$2; mkdir -p "$W"
[ -f "$W/body.json" ] || node prep.mjs "$W"
$PY coat.py "$W" | grep -E "abrigo|caída"; $PY wardrobe.py "$W" | grep total; $PY bake.py "$W" | grep -E "atlas|uv"; $PY clips.py "$W" | tail -2; $PY check.py "$W"; node build.mjs "$W" watchman-y
