#!/bin/sh
set -eu

DATA_DIRECTORY="${DATA_DIR:-/app/data}"
mkdir -p "${DATA_DIRECTORY}/uploads"

if [ "$(id -u)" = "0" ]; then
    # Fix host bind-mount ownership on Linux (e.g., Raspberry Pi) before dropping to node.
    if [ -n "$(find "${DATA_DIRECTORY}" \( ! -user node -o ! -group node \) -print -quit 2>/dev/null || true)" ]; then
        chown -R node:node "${DATA_DIRECTORY}" 2>/dev/null || true
    fi
    if command -v su-exec >/dev/null 2>&1; then
        exec su-exec node:node "$@"
    elif command -v gosu >/dev/null 2>&1; then
        exec gosu node:node "$@"
    elif command -v setpriv >/dev/null 2>&1; then
        exec setpriv --reuid="$(id -u node)" --regid="$(id -g node)" --init-groups "$@"
    fi
    exec su -s /bin/sh node -c 'exec "$@"' -- "$@"
fi

exec "$@"
