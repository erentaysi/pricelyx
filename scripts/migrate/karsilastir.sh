#!/usr/bin/env bash
# Eski ve yeni veritabanini karsilastirir: her tablonun satir sayisi, izinler, kurallar, dizinler, fonksiyonlar, zamanli isler.
# Kullanim: bash scripts/migrate/karsilastir.sh <klasor>
set -euo pipefail
cd "$(dirname "$0")/../.."
D="$1"; mkdir -p "$D"; P="$HOME/tools/pgsql/bin"; export PGCONNECT_TIMEOUT=20
url(){ grep "^$1=" .env.migrate | cut -d= -f2- | tr -d '\r'; }
cat > "$D/say.sql" <<'Q'
set search_path = pg_catalog;
select format('select %L, count(*) from %I.%I', 'satir '||n.nspname||'.'||relname, n.nspname, relname) from pg_class c join pg_namespace n on n.oid=relnamespace
 where (nspname in ('public','archive','supabase_migrations') and relkind in ('r','m')) or (nspname='auth' and relname in ('users','identities')) order by nspname, relname \gexec
select 'izin', n.nspname, relname, relrowsecurity, (select string_agg(a::text, ',' order by a::text) from unnest(coalesce(relacl, acldefault(case relkind when 'S' then 's' else 'r' end::"char", relowner))) a) from pg_class c join pg_namespace n on n.oid=relnamespace where nspname in ('public','archive') and relkind in ('r','v','m','S') order by 2,3;
select 'sutun izni', relname, attname, (select string_agg(a::text, ',' order by a::text) from unnest(attacl) a) from pg_attribute t join pg_class c on c.oid=attrelid where attacl is not null and relnamespace in ('public'::regnamespace,'archive'::regnamespace) order by 2,3;
select 'kural', schemaname, tablename, policyname, permissive, roles, cmd, md5(coalesce(qual,'')||'|'||coalesce(with_check,'')) from pg_policies where schemaname in ('public','archive','storage') order by 2,3,4;
select 'dizin', schemaname, indexname, md5(indexdef) from pg_indexes where schemaname in ('public','archive') order by 2,3;
select 'kisit', conrelid::regclass, conname, md5(pg_get_constraintdef(oid)) from pg_constraint where connamespace in ('public'::regnamespace,'archive'::regnamespace) order by 2::text,3;
select 'fonksiyon', p.oid::regprocedure::text, md5(prosrc), prosecdef, (select string_agg(a::text, ',' order by a::text) from unnest(proacl) a) from pg_proc p where pronamespace='public'::regnamespace and not exists (select 1 from pg_depend d where d.objid=p.oid and d.deptype='e') order by 2;
select 'tetik', tgrelid::regclass::text, tgname from pg_trigger t join pg_class c on c.oid=tgrelid where not tgisinternal and (relnamespace='public'::regnamespace or tgname='on_auth_user_created') order by 2,3;
select 'cron', jobname, schedule, active from cron.job order by 2;
Q
for k in OLD NEW; do "$P/psql.exe" "$(url ${k}_DB_URL)" -w -At -v ON_ERROR_STOP=1 -f "$D/say.sql" | tr -d '\r' > "$D/$k.txt" & done; wait
echo "eski $(wc -l < "$D/OLD.txt") satir, yeni $(wc -l < "$D/NEW.txt") satir"
if diff "$D/OLD.txt" "$D/NEW.txt" > "$D/fark.txt"; then echo "HEPSI AYNI"; else echo "FARK VAR:"; head -60 "$D/fark.txt"; exit 1; fi
