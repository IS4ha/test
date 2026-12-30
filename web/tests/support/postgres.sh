#!/usr/bin/env bash
# Starts a throwaway Postgres for the tests: bash tests/support/postgres.sh <folder> <port>
# Set TEST_DATABASE_URL instead to use a server you already have.
set -euo pipefail
dir=$1; port=$2; bin=$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)
as() { if [ "$(id -u)" = 0 ]; then runuser -u postgres -- "$@"; else "$@"; fi; }
if [ ! -d "$dir" ]; then
  mkdir -p "$dir"; [ "$(id -u)" = 0 ] && chown postgres "$dir"
  as "$bin/initdb" -D "$dir" -U postgres --auth=trust >/dev/null
fi
as "$bin/pg_ctl" -D "$dir" status >/dev/null 2>&1 ||
  as "$bin/pg_ctl" -D "$dir" -o "-p $port -c listen_addresses=127.0.0.1 -c unix_socket_directories='' -c fsync=off" -l "$dir/log" -w start >/dev/null
