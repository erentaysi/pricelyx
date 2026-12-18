#!/usr/bin/env bash
# Veritabanini Seul'den Frankfurt'a tasir. Eski proje yalnizca okunur. Yeni proje bos degilse durur.
# Kullanim: bash scripts/migrate/tasi.sh <dokum-klasoru>
set -euo pipefail
cd "$(dirname "$0")/../.."
D="$1"; mkdir -p "$D"; P="$HOME/tools/pgsql/bin"; export PGCONNECT_TIMEOUT=20
url(){ grep "^$1=" .env.migrate | cut -d= -f2- | tr -d '\r'; }
OLD=$(url OLD_DB_URL); NEW=$(url NEW_DB_URL)
[[ "$OLD" == *gocwltgntiiklxwljdin* && "$NEW" == *thplpifsswjckrctichj* ]] || { echo "Adresler ters ya da eksik"; exit 1; }
n=$("$P/psql.exe" "$NEW" -w -Atc "select count(*) from pg_tables where schemaname in ('public','archive')" | tr -d '\r')
[ "$n" = 0 ] || { echo "Yeni projede zaten $n tablo var, durdum"; exit 1; }
say(){ echo "$(date +%H:%M:%S) $*"; }
say "dokum basladi"
"$P/pg_dump.exe" "$OLD" -Fc -n public -n archive -n supabase_migrations -f "$D/app.dump"
"$P/pg_dump.exe" "$OLD" -Fc -a -n auth -T auth.schema_migrations -f "$D/auth.dump"
say "dokum bitti, yukleme basladi"
"$P/pg_restore.exe" -l "$D/app.dump" | grep -vE ' SCHEMA - public |COMMENT - SCHEMA public|DEFAULT ACL .* supabase_admin' > "$D/app.list"
"$P/pg_restore.exe" -L "$D/app.list" -f "$D/app.sql" "$D/app.dump"
"$P/pg_restore.exe" -a -f "$D/auth.sql" "$D/auth.dump"
# Tek islem: bir hata olursa yeni projede hicbir sey kalmaz. Kullanicilar once gelir (public tablolari onlara baglidir).
{ echo 'BEGIN; SET session_replication_role = replica;'
  echo 'create extension if not exists pg_trgm schema public; create extension if not exists pg_net schema public; create extension if not exists pg_cron;'
  grep -vE '^\\(un)?restrict' "$D/auth.sql"; grep -vE '^\\(un)?restrict' "$D/app.sql"; echo 'COMMIT;'; } > "$D/hepsi.sql"
"$P/psql.exe" "$NEW" -w -q -v ON_ERROR_STOP=1 -f "$D/hepsi.sql" > "$D/yukleme.log" 2>&1 || { grep -E 'ERROR|FATAL' "$D/yukleme.log" | cut -c1-300; say "YUKLEME OLMADI"; exit 1; }
say "yukleme bitti"
"$P/psql.exe" "$NEW" -w -q -v ON_ERROR_STOP=1 -f scripts/migrate/after-restore.sql
say "zamanli isler ve istatistikler tamam"
