#!/bin/sh
set -e
mkdir -p /app/data /app/data/backups /app/uploads /app/uploads/audio
exec "$@"
