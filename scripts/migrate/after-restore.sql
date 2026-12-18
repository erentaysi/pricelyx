-- Yeni (Frankfurt) projede, döküm yüklendikten sonra çalıştırılır.
-- Zamanlı işler (pg_cron) dökümle gelmez: yeniden kurulur.
create extension if not exists pg_cron;
select cron.schedule('refresh-social-gap',   '40 1,7,13,19 * * *', 'SELECT public.refresh_social_gap_cache()');
select cron.schedule('refresh-social-drop',  '42 1,7,13,19 * * *', 'SELECT public.refresh_social_drop_cache()');
select cron.schedule('refresh-listing-stats', '20 2 * * *',        'SELECT public.piinti_refresh_listing_stats()');
-- İstatistikler (sorgu planları için) tazelenir.
analyze;
-- auth.users uzerindeki tetikleyici dokumle gelmez: yeni uyeye profil acar.
create or replace trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
-- API (PostgREST) yeni tablolari tanisin: yukleme sirasinda tetikleyiciler kapali oldugu icin kendiliginden olmaz.
notify pgrst, 'reload schema';
