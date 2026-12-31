#!/bin/bash
# Tries schema.sql in a throwaway local Postgres. Needs the postgres programs installed; nothing touches the real project.
set -e
cd "$(dirname "$0")"
export PATH=$PATH:$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | tail -1)
dir=$(mktemp -d); trap 'pg_ctl -D $dir/db -m immediate stop >/dev/null 2>&1; rm -rf $dir' EXIT
initdb -D $dir/db -U postgres -A trust >/dev/null
pg_ctl -D $dir/db -o "-k $dir -c listen_addresses=''" -w -l $dir/log start >/dev/null
sql() { psql -h $dir -U postgres -v ON_ERROR_STOP=1 -q "$@"; }
sql -c 'create role anon; create role authenticated;' -f schema.sql -f test.sql
echo database ok
