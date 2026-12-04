-- ANNULATION de la migration 20261205120000_ressources_direction.sql.
--
-- À n'utiliser que pour rendre aux Head of le droit d'ajouter, modifier et
-- supprimer les ressources utiles. Remet les trois règles d'avant (vérifié
-- par `node scripts/tests-base/annulation.mjs`). Ce fichier n'est pas dans
-- supabase/migrations/ : il ne s'applique jamais tout seul. Pour l'utiliser,
-- le coller dans l'éditeur SQL de Supabase.
--
-- Aucune donnée n'est touchée : seuls les droits changent. Le site garde
-- les formulaires cachés aux Head of tant que le code n'est pas annulé
-- (NIVEAU_GESTION dans src/app/admin/ressources/page.js).
begin;

drop policy "Ressources : ajout par la direction" on public.ressource;
drop policy "Ressources : modification par la direction" on public.ressource;
drop policy "Ressources : suppression par la direction" on public.ressource;

create policy "Ressources : ajout par un Head of ou la direction"
  on public.ressource for insert to authenticated
  with check ((select public.mon_niveau()) >= 2);

create policy "Ressources : modification par un Head of ou la direction"
  on public.ressource for update to authenticated
  using ((select public.mon_niveau()) >= 2)
  with check ((select public.mon_niveau()) >= 2);

create policy "Ressources : suppression par un Head of ou la direction"
  on public.ressource for delete to authenticated
  using ((select public.mon_niveau()) >= 2);

comment on table public.ressource is
  'Liens utiles de l''équipe, affichés dans l''espace équipe. Modifiables par les Head of et la direction.';

delete from supabase_migrations.schema_migrations where version = '20261205120000';

commit;
