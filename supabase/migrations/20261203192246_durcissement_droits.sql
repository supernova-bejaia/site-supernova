-- Durcissement des droits (audit de sécurité du 3 décembre 2026).
--
-- 1. Le motif de fin d'une fonction n'est plus lisible par tous les
--    membres : seulement par la direction et par la personne concernée,
--    via la fonction motifs_fin().
-- 2. Un membre ne lit que les fiches des membres ACTUELS du Noyau (plus
--    celles des anciens membres).
-- 3. Les visiteurs et les comptes connectés perdent les droits dont ils
--    n'ont pas besoin sur six tables (écriture, vidage, déclencheurs…).
--    Les règles RLS bloquaient déjà ces écritures : c'est une seconde
--    barrière, au cas où une règle serait un jour mal écrite.
--    Les inscriptions (formulaires Orbite et événements) passent par des
--    fonctions de la base qui ne dépendent pas de ces droits.

-- ---------- 1. Motif de fin d'une fonction ----------
-- Lecture accordée colonne par colonne, sans le motif (un droit sur toute
-- la table l'emporterait sur le retrait d'une seule colonne).
revoke select on table public.occupation from authenticated;
grant select (id_occupation, id_personne, code_fonction, id_departement, debut, fin, nomme_par, created_at)
  on table public.occupation to authenticated;

create or replace function public.motifs_fin(p_personne uuid)
returns table (id_occupation uuid, motif_fin text)
language sql
stable
security definer
set search_path to ''
as $$
  select o.id_occupation, o.motif_fin
  from public.occupation o
  where o.id_personne = p_personne
    and o.fin is not null
    and (public.mon_niveau() >= 3 or p_personne = public.ma_personne());
$$;

revoke all on function public.motifs_fin(uuid) from public, anon;
grant execute on function public.motifs_fin(uuid) to authenticated;

-- ---------- 2. Fiches lisibles par un membre : Noyau actuel ----------
create or replace function public.est_du_noyau(p_personne uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select exists (
    select 1 from public.adhesion a
    where a.id_personne = p_personne
      and a.type = 'NOYAU'
      and a.statut = 'ACTIVE'
  );
$$;

-- ---------- 3. Droits des visiteurs et des comptes connectés ----------
-- Table des accès : personne ne la lit ni ne l'écrit directement
-- (fonctions ma_personne, mon_niveau… seulement).
revoke all on table public.acces_admin from anon, authenticated;

-- Lecture seule (selon les règles RLS) pour les comptes connectés ;
-- rien pour les visiteurs.
revoke all on table public.adhesion, public.saison, public.interet_adhesion from anon, authenticated;
grant select on table public.adhesion, public.saison, public.interet_adhesion to authenticated;

-- Centres d'intérêt : lecture publique (formulaire « Rejoindre »).
revoke all on table public.centre_interet from anon, authenticated;
grant select on table public.centre_interet to anon, authenticated;

-- Personnes : aucun droit pour les visiteurs ; lecture des colonnes non
-- sensibles pour les comptes connectés (email et téléphone : fonctions
-- réservées à la direction).
revoke all on table public.personne from anon, authenticated;
grant select (id_personne, nom, prenom, etablissement, filiere, annee, fondateur, created_at, updated_at)
  on table public.personne to authenticated;
