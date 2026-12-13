#!/usr/bin/env bash
# Security test of the database: loads supabase/setup.sql into a throwaway local
# Postgres (with a stand-in for Supabase's auth/storage), seeds two classes and
# then tries, as students, teachers and anonymous visitors, to read or change
# data that is not theirs. Also checks the normal flows still work.
#
#   bash supabase/tests/run.sh        (needs Postgres 15+ binaries: initdb, pg_ctl, psql)
#
# Exit code 0 = every attack was blocked and every normal flow worked.
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SETUP="${SETUP_SQL:-$HERE/../setup.sql}"
BIN="$(pg_config --bindir 2>/dev/null || true)"
[ -x "$BIN/initdb" ] || BIN="$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)"
[ -x "$BIN/initdb" ] || { echo "Postgres binaries (initdb) not found."; exit 2; }

WORK="$(mktemp -d)"; PORT="${RLS_TEST_PORT:-54329}"
RUNAS=""
if [ "$(id -u)" = 0 ]; then id postgres >/dev/null 2>&1 || useradd -m postgres; chown postgres "$WORK"; RUNAS="su postgres -c"; fi
pg() { if [ -n "$RUNAS" ]; then $RUNAS "$*"; else bash -c "$*"; fi; }
cleanup() { pg "$BIN/pg_ctl -D $WORK/data -m immediate stop" >/dev/null 2>&1 || true; rm -rf "$WORK"; }
trap cleanup EXIT

pg "$BIN/initdb -D $WORK/data -A trust -U postgres" >/dev/null
pg "$BIN/pg_ctl -D $WORK/data -o '-p $PORT -k $WORK -c listen_addresses=' -l $WORK/pg.log -w start" >/dev/null

export PSQL="psql -h $WORK -p $PORT -U postgres -X -q"
$PSQL -d postgres -v ON_ERROR_STOP=1 >/dev/null <<SQL
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create role supabase_auth_admin nologin;
create database ecyr;
SQL
export PSQL="$PSQL -d ecyr"
$PSQL -v ON_ERROR_STOP=1 -f "$HERE/stub.sql" >/dev/null
$PSQL -v ON_ERROR_STOP=1 -f "$SETUP" >"$WORK/setup.log" 2>&1 || { tail -20 "$WORK/setup.log"; echo "setup.sql failed to load"; exit 1; }
$PSQL -v ON_ERROR_STOP=1 -f "$HERE/seed.sql" >/dev/null
$PSQL -c "grant usage on schema auth to supabase_auth_admin; grant insert, select on auth.users to supabase_auth_admin; insert into public.teacher_invites(code) values ('NEWINV');" >/dev/null

bash "$HERE/checks.sh"
