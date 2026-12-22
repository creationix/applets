#!/bin/sh
# Builds libs/mesh.wasm from libs/mesh.ents with the pinned Encantis compiler, so
# the module is the same bytes wherever it is built. To move to another version,
# change it here, run this, and commit the wasm along with it.
#   ENCANTIS (default: encantis) is the compiler's command.
set -e
ENCANTIS_VERSION=0.9.0
cd "$(dirname "$0")/.."
ENCANTIS=${ENCANTIS:-encantis}
have=$($ENCANTIS --version 2>/dev/null | awk '{print $2}')
[ "$have" = "$ENCANTIS_VERSION" ] || { echo "mesh.sh: needs encantis $ENCANTIS_VERSION, found ${have:-none} at $ENCANTIS" >&2; exit 1; }
$ENCANTIS wasm --release -o libs/mesh.wasm libs/mesh.ents
