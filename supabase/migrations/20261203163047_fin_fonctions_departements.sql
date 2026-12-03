-- Fin d'une fonction et fin d'une affectation : règles métier (cadrage CRM).
--
-- 1. Certaines fonctions ne se retirent pas : leur mandat se termine
--    seulement à la nomination du successeur (passation), pour qu'il y ait
--    toujours quelqu'un qui peut nommer la nouvelle équipe. C'est une
--    propriété de la fonction (colonne fin_par_passation), modifiable sans
--    toucher au code : aujourd'hui, le Président.
--
-- 2. Un Head of reste rangé dans son département : on ne peut pas le
--    retirer de ce département (ni l'en changer) tant qu'il en est le Head
--    of. Il faut d'abord retirer la fonction, ou nommer un autre Head of.
--
-- 3. Nommer quelqu'un Head of d'un département le range dans ce
--    département s'il n'en a pas encore (s'il en a déjà un, c'est un
--    intérim : son département ne change pas).

-- ---------- 1. Fonctions qui se terminent par passation ----------
alter table public.fonction
  add column fin_par_passation boolean not null default false;

comment on column public.fonction.fin_par_passation is
  'Vrai : la fonction ne se retire pas, le mandat se termine à la nomination du successeur.';

update public.fonction set fin_par_passation = true where code = 'PRESIDENT';

create or replace function public.terminer_fonction(p_occupation uuid, p_motif text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_personne  uuid;
  v_niveau    smallint;
  v_passation boolean;
  v_libelle   text;
begin
  select o.id_personne, f.niveau, f.fin_par_passation, f.libelle
    into v_personne, v_niveau, v_passation, v_libelle
  from public.occupation o
  join public.fonction f on f.code = o.code_fonction
  where o.id_occupation = p_occupation
    and o.fin is null;

  if v_personne is null then
    raise exception 'Aucune fonction en cours ne correspond.' using errcode = '22023';
  end if;
  if v_passation then
    raise exception 'Le mandat de % se termine à la nomination de son successeur : nommez la personne qui prend la suite.', v_libelle
      using errcode = '22023';
  end if;
  if v_niveau >= 3 and not public.est_proprietaire() then
    raise exception 'Seul le compte propriétaire retire le Président ou le Chief Supervisor.'
      using errcode = '42501';
  end if;
  if public.mon_niveau() < 3 then
    raise exception 'Seuls le Président et le Chief Supervisor retirent une fonction.'
      using errcode = '42501';
  end if;
  if v_personne = public.ma_personne() then
    raise exception 'Personne ne peut modifier ses propres fonctions.' using errcode = '42501';
  end if;
  if nullif(btrim(p_motif), '') is null then
    raise exception 'Le motif est obligatoire.' using errcode = '22023';
  end if;

  update public.occupation
  set fin = current_date,
      motif_fin = btrim(p_motif)
  where id_occupation = p_occupation;
end;
$$;

-- ---------- 2. Affectation : un Head of reste dans son département ----------
create or replace function public.affecter_departement(p_adhesion uuid, p_departement uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_personne  uuid;
  v_type      text;
  v_actuel    uuid;
  v_nom       text;
begin
  if public.mon_niveau() < 3 then
    raise exception 'Seuls le Président et le Chief Supervisor affectent les départements.'
      using errcode = '42501';
  end if;

  select ad.id_personne, ad.type, ad.id_departement into v_personne, v_type, v_actuel
  from public.adhesion ad
  where ad.id_adhesion = p_adhesion;

  if v_personne is null then
    raise exception 'Adhésion inconnue.' using errcode = '22023';
  end if;
  if v_type <> 'NOYAU' then
    raise exception 'Seule une adhésion au Noyau a un département.' using errcode = '22023';
  end if;
  if v_personne = public.ma_personne() then
    raise exception 'Personne ne modifie sa propre affectation.' using errcode = '42501';
  end if;
  if p_departement is not null and not exists (
    select 1 from public.departement d
    where d.id_departement = p_departement and d.actif
  ) then
    raise exception 'Département inconnu ou inactif.' using errcode = '22023';
  end if;

  if v_actuel is not null and p_departement is distinct from v_actuel then
    select d.nom into v_nom
    from public.occupation o
    join public.departement d on d.id_departement = o.id_departement
    where o.id_personne = v_personne
      and o.code_fonction = 'HEAD_OF'
      and o.id_departement = v_actuel
      and o.fin is null;
    if v_nom is not null then
      raise exception 'Cette personne est Head of %. Retirez d''abord cette fonction, ou nommez un autre Head of %.', v_nom, v_nom
        using errcode = '22023';
    end if;
  end if;

  update public.adhesion
  set id_departement = p_departement
  where id_adhesion = p_adhesion;
end;
$$;

-- ---------- 3. Nommer Head of range dans le département ----------
create or replace function public.nommer(p_personne uuid, p_fonction text, p_departement uuid default null)
returns uuid
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_moi    uuid := public.ma_personne();
  v_niveau smallint;
  v_par_departement boolean;
  v_id     uuid;
begin
  select f.niveau, f.par_departement into v_niveau, v_par_departement
  from public.fonction f where f.code = p_fonction;
  if v_niveau is null then
    raise exception 'Fonction inconnue.' using errcode = '22023';
  end if;

  if v_niveau >= 3 and not public.est_proprietaire() then
    raise exception 'Seul le compte propriétaire nomme le Président et le Chief Supervisor.'
      using errcode = '42501';
  end if;
  if public.mon_niveau() < 3 then
    raise exception 'Seuls le Président et le Chief Supervisor nomment les responsables.'
      using errcode = '42501';
  end if;
  if p_personne is null or p_personne = v_moi then
    raise exception 'Personne ne peut modifier ses propres fonctions.'
      using errcode = '42501';
  end if;

  if exists (
    select 1 from public.occupation o
    where o.code_fonction = p_fonction
      and o.id_departement is not distinct from p_departement
      and o.fin is null
      and o.id_personne = p_personne
  ) then
    raise exception 'Cette personne occupe déjà cette fonction.' using errcode = '22023';
  end if;

  -- Passation : le titulaire actuel termine sa fonction.
  update public.occupation o
  set fin = current_date,
      motif_fin = 'Passation : successeur nommé'
  where o.code_fonction = p_fonction
    and o.id_departement is not distinct from p_departement
    and o.fin is null;

  insert into public.occupation (id_personne, code_fonction, id_departement, nomme_par)
  values (p_personne, p_fonction, p_departement, v_moi)
  returning id_occupation into v_id;

  -- Head of : rangé dans le département s'il n'en a pas encore.
  if v_par_departement then
    update public.adhesion ad
    set id_departement = p_departement
    where ad.id_personne = p_personne
      and ad.type = 'NOYAU'
      and ad.statut = 'ACTIVE'
      and ad.id_departement is null;
  end if;

  return v_id;
end;
$$;
