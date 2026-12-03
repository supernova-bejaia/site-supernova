-- Liste de l'équipe (rubrique « Équipe » de l'espace équipe).
--
-- Les membres actuels du Noyau, avec leur département : ce sont des
-- « données de travail » (cadrage CRM), visibles par tout membre.
-- Un membre (niveau 1) ne lit pas les adhésions des autres : cette
-- fonction lui donne seulement ce qu'il faut pour la liste, rien de plus
-- (ni email, ni téléphone, ni établissement).
-- Les fonctions occupées se lisent dans la table occupation, déjà ouverte
-- aux membres.

create or replace function public.equipe_noyau()
returns table (
  id_personne uuid,
  prenom text,
  nom text,
  fondateur boolean,
  id_adhesion uuid,
  id_departement uuid,
  departement text
)
language sql
stable
security definer
set search_path to ''
as $$
  select distinct on (p.id_personne)
         p.id_personne, p.prenom, p.nom, p.fondateur,
         ad.id_adhesion, d.id_departement, d.nom
  from public.adhesion ad
  join public.personne p on p.id_personne = ad.id_personne
  left join public.departement d on d.id_departement = ad.id_departement
  where ad.type = 'NOYAU'
    and ad.statut = 'ACTIVE'
    and public.mon_niveau() >= 1
  order by p.id_personne, ad.date_debut desc;
$$;

revoke all on function public.equipe_noyau() from public, anon;
grant execute on function public.equipe_noyau() to authenticated;
