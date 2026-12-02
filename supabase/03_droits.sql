-- ============================================================
-- My Event by BELANIM.FR — droits d'accès de l'appli aux tables
-- (sans danger : la sécurité ligne par ligne reste active)
-- ============================================================
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
grant execute on function public.submit_song_request(text,text,text,text) to anon;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;

-- Vérification : doit afficher des lignes pour « authenticated »
select table_name, privilege_type from information_schema.role_table_grants
where grantee = 'authenticated' and table_schema = 'public' and table_name = 'profiles';
