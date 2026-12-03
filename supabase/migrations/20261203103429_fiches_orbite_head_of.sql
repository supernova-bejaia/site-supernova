-- Fiches Orbite : lisibles à partir du niveau Head of.
--
-- Avant : tout membre du Noyau (niveau 1) pouvait lire toutes les fiches
-- (personne), toutes les adhésions et tous les centres d'intérêt choisis,
-- donc les noms, établissements et filières des membres de l'Orbite.
-- (Les emails et téléphones, eux, étaient déjà réservés à la direction.)
--
-- Après :
--   personne         : Head of et plus ; un membre lit seulement sa propre
--                      fiche et celles des membres du Noyau (actuels ou
--                      anciens : référents des contacts, responsables
--                      d'événements) ;
--   adhesion         : Head of et plus ; un membre lit ses adhésions ;
--   interet_adhesion : Head of et plus.
--
-- Le pointage des événements reste ouvert à tout membre : il lit le nom et
-- le prénom des inscrits par la fonction inscrits_evenement(), et rien
-- d'autre sur eux.

-- La personne a-t-elle fait partie du Noyau (adhésion Noyau, en cours ou
-- terminée) ? Fonction de la base : elle ne dépend pas de ce que le compte
-- connecté a le droit de lire.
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
  );
$$;

revoke all on function public.est_du_noyau(uuid) from public, anon;
grant execute on function public.est_du_noyau(uuid) to authenticated;

-- ---------- personne ----------
drop policy "Lecture par l'equipe autorisee" on public.personne;
create policy "Lecture : Head of et plus, sinon soi-meme et le Noyau"
  on public.personne
  for select
  to authenticated
  using (
    (select public.mon_niveau()) >= 2
    or (
      (select public.mon_niveau()) >= 1
      and (
        id_personne = (select public.ma_personne())
        or public.est_du_noyau(id_personne)
      )
    )
  );

-- ---------- adhesion ----------
drop policy "Lecture par l'equipe autorisee" on public.adhesion;
create policy "Lecture : Head of et plus, sinon ses adhesions"
  on public.adhesion
  for select
  to authenticated
  using (
    (select public.mon_niveau()) >= 2
    or (
      (select public.mon_niveau()) >= 1
      and id_personne = (select public.ma_personne())
    )
  );

-- ---------- interet_adhesion ----------
drop policy "Lecture par l'equipe autorisee" on public.interet_adhesion;
create policy "Lecture : Head of et plus"
  on public.interet_adhesion
  for select
  to authenticated
  using ((select public.mon_niveau()) >= 2);

-- ---------- Inscrits d'un événement, pour le pointage ----------
-- Tout membre du Noyau (niveau 1) : nom et prénom des inscrits, statut et
-- origine de l'inscription. Ni email ni téléphone (coordonnees_inscrits,
-- direction seulement). Rien pour un compte sans accès.
create or replace function public.inscrits_evenement(p_evenement uuid)
returns table (
  id_inscription uuid,
  statut text,
  origine text,
  created_at timestamptz,
  id_personne uuid,
  nom text,
  prenom text
)
language sql
stable
security definer
set search_path to ''
as $$
  select i.id_inscription, i.statut, i.origine, i.created_at,
         p.id_personne, p.nom, p.prenom
  from public.inscription_evenement i
  join public.personne p on p.id_personne = i.id_personne
  where i.id_evenement = p_evenement
    and public.mon_niveau() >= 1
  order by i.created_at;
$$;

revoke all on function public.inscrits_evenement(uuid) from public, anon;
grant execute on function public.inscrits_evenement(uuid) to authenticated;
