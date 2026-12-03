-- =====================================================================
-- Supernova — Migration : ressources utiles
--
-- Objectif : rassembler dans l'espace équipe les liens de l'association
-- (Drive, site, Instagram, documents de référence), sans faire sortir
-- de l'espace équipe. Les liens sont dans la base et non dans le code :
-- le dépôt est public.
--
--   1. ressource      : un lien (titre, adresse, catégorie, description)
--   2. règles d'accès : l'équipe (niveau ≥ 1) lit ; la direction
--                       (niveau ≥ 3) ajoute, modifie et supprime
--
-- Ce que cette migration ne fait PAS : aucun lien n'est créé. La
-- direction les ajoute depuis la page « Ressources utiles ».
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. RESSOURCE : un lien utile
-- ---------------------------------------------------------------------
create table public.ressource (
  id_ressource uuid primary key default gen_random_uuid(),
  titre        text not null check (char_length(btrim(titre)) between 1 and 100),
  -- https seulement : ni lien « javascript: », ni lien non chiffré.
  url          text not null check (char_length(url) <= 2000 and url ~* '^https://[^[:space:]]+$'),
  categorie    text not null default 'AUTRE'
               check (categorie in ('DOCUMENTS', 'RESEAUX', 'AUTRE')),
  description  text check (char_length(description) <= 300),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

comment on table public.ressource is
  'Liens utiles de l''équipe, affichés dans l''espace équipe. Modifiables par la direction.';

create trigger ressource_maj_updated_at
  before update on public.ressource
  for each row
  execute function public.maj_updated_at();

-- ---------------------------------------------------------------------
-- 2. Règles d'accès
-- Les visiteurs (anon) n'ont aucun droit. Toute l'équipe lit ; seule
-- la direction (niveau 3 et plus) écrit.
-- ---------------------------------------------------------------------
alter table public.ressource enable row level security;

revoke all on public.ressource from anon, authenticated;

grant select on public.ressource to authenticated;
grant insert (titre, url, categorie, description) on public.ressource to authenticated;
grant update (titre, url, categorie, description) on public.ressource to authenticated;
grant delete on public.ressource to authenticated;

create policy "Ressources : lecture par l'equipe"
  on public.ressource for select to authenticated
  using ((select public.est_admin()));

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