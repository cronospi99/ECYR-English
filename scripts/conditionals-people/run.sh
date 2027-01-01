#!/usr/bin/env bash
# Tubería completa de una persona. Uso: run.sh <python del venv con bpy, scikit-image, scipy, trimesh, embreex, rtree, pillow> <carpeta>/<watchman-y|lantern-x|fuel-z>
set -e; cd "$(dirname "$0")"; PY=$1; W=$2; ID=$(basename "$W"); mkdir -p "$W"
[ -f "$W/body.json" ] || node prep.mjs "$W"
case $ID in watchman-y) [ -f "$W/coat.npz" ] || $PY coat_y.py "$W" | grep caída; $PY wear_y.py "$W" | grep total ;; lantern-x) $PY wear_x.py "$W" | grep total ;; fuel-z) $PY wear_z.py "$W" | grep total ;; esac
$PY bake.py "$W" | grep atlas; $PY clips.py "$W" | grep alcance; $PY check.py "$W"; node build.mjs "$W"
