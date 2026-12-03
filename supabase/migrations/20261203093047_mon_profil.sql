-- Profil du compte connecté, pour l'espace équipe (en-tête et « Mon compte »).
--
-- Renvoie seulement ce qui concerne la personne connectée : son nom, son
-- département (adhésion Noyau active), ses fonctions en cours et son niveau
-- de droits. Rien sur les autres personnes, ni email ni téléphone.
-- Renvoie null si le compte n'est relié à aucune personne.

create or replace function public.mon_profil()
returns jsonb
language sql
stable
security definer
set search_path to ''
as $$
  select jsonb_build_object(
    'prenom', p.prenom,
    'nom', p.nom,
    'niveau', public.mon_niveau(),
    'proprietaire', public.est_proprietaire(),
    'departement', (
      select d.nom
      from public.adhesion ad
      join public.departement d on d.id_departement = ad.id_departement
      where ad.id_personne = p.id_personne
        and ad.type = 'NOYAU'
        and ad.statut = 'ACTIVE'
      order by ad.date_debut desc
      limit 1
    ),
    'fonctions', coalesce((
      select jsonb_agg(
        jsonb_build_object('libelle', f.libelle, 'departement', d.nom, 'debut', o.debut)
        order by f.niveau desc, o.debut
      )
      from public.occupation o
      join public.fonction f on f.code = o.code_fonction
      left join public.departement d on d.id_departement = o.id_departement
      where o.id_personne = p.id_personne
        and o.fin is null
        and o.debut <= current_date
    ), '[]'::jsonb)
  )
  from public.personne p
  where p.id_personne = public.ma_personne();
$$;

revoke all on function public.mon_profil() from public, anon;
grant execute on function public.mon_profil() to authenticated;
