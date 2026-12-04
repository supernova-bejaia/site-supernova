-- =====================================================================
-- Supernova — Migration : ressources utiles gérées par la direction
--
-- Avant : les Head of et la direction (niveau ≥ 2) ajoutaient, modifiaient
-- et supprimaient les liens utiles. Désormais : la direction seulement
-- (niveau ≥ 3). Toute l'équipe continue de les lire.
--
-- Seules les trois règles d'écriture changent ; la table, les droits sur
-- les colonnes et la règle de lecture restent ceux de ressources_utiles.
-- =====================================================================

drop policy "Ressources : ajout par un Head of ou la direction" on public.ressource;
drop policy "Ressources : modification par un Head of ou la direction" on public.ressource;
drop policy "Ressources : suppression par un Head of ou la direction" on public.ressource;

create policy "Ressources : ajout par la direction"
  on public.ressource for insert to authenticated
  with check ((select public.mon_niveau()) >= 3);

create policy "Ressources : modification par la direction"
  on public.ressource for update to authenticated
  using ((select public.mon_niveau()) >= 3)
  with check ((select public.mon_niveau()) >= 3);

create policy "Ressources : suppression par la direction"
  on public.ressource for delete to authenticated
  using ((select public.mon_niveau()) >= 3);

comment on table public.ressource is
  'Liens utiles de l''équipe, affichés dans l''espace équipe. Modifiables par la direction.';
