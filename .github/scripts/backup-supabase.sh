#!/usr/bin/env bash
set -euo pipefail

: "${DIRECT_URL:?DIRECT_URL secret is required}"
: "${BACKUP_PASSPHRASE:?BACKUP_PASSPHRASE secret is required}"
: "${RUNNER_TEMP:?RUNNER_TEMP is required}"

dump="$RUNNER_TEMP/medwaste-public-auth.dump"
encrypted="$RUNNER_TEMP/medwaste-public-auth.dump.gpg"
passphrase_file="$RUNNER_TEMP/medwaste-backup-passphrase"
trap 'rm -f "$dump" "$passphrase_file"' EXIT

umask 077
printf '%s' "$BACKUP_PASSPHRASE" > "$passphrase_file"
docker run --rm --network host -e DIRECT_URL postgres:17-alpine \
  sh -c 'pg_dump --dbname="$DIRECT_URL" --format=custom --no-owner --no-acl --schema=public --schema=auth' > "$dump"
test -s "$dump"
gpg --batch --yes --symmetric --cipher-algo AES256 --pinentry-mode loopback \
  --passphrase-file "$passphrase_file" --output "$encrypted" "$dump"
test -s "$encrypted"
printf 'Encrypted Supabase backup created.\n'
