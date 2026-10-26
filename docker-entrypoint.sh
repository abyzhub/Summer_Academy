#!/bin/sh
# Prepares the database in the persistent /app/data volume, then starts the app.
set -e

mkdir -p /app/data/backups

# Create or update the schema. Refuses (and stops the container) if a change would lose data:
# back up and migrate manually in that case.
npx prisma db push --skip-generate

# Idempotent: adds settings, badges, the skill library and default data only where missing
npx prisma db seed

exec npx next start -H "${HOSTNAME:-0.0.0.0}" -p "${PORT:-3000}"
