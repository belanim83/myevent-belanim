-- ============================================================
-- My Event by BELANIM.FR — donner le rôle DJ à ton compte
-- 1) Supabase › Authentication › Users › « Add user » › « Create new user »
--    avec ton e-mail pro (cocher « Auto Confirm User »).
-- 2) Remplace l'adresse ci-dessous par la même, puis « Run ».
-- ============================================================
update public.profiles set role = 'dj', display_name = 'BELANIM.FR'
where email = 'TON-EMAIL@ICI.fr';

-- Vérification : doit afficher une ligne avec role = dj
select email, role from public.profiles where role = 'dj';
