-- Carnet de contacts : un nouveau contact a au moins un téléphone ou un
-- email (sinon on ne peut pas le joindre). Les contacts existants et la
-- modification d'une fiche ne sont pas concernés.
--
-- Identique à la version précédente d'ajouter_contact, avec la
-- vérification en tête (code 22023, lu par le site).
create or replace function public.ajouter_contact(
  p_nom text,
  p_lieu_rencontre text,
  p_date_rencontre date,
  p_visibilite text,
  p_organisation text default null::text,
  p_poste text default null::text,
  p_raison_rencontre text default null::text,
  p_conditions text default null::text,
  p_notes text default null::text,
  p_partenaire boolean default false,
  p_telephones text[] default '{}'::text[],
  p_emails text[] default '{}'::text[]
)
returns uuid
language plpgsql
set search_path to ''
as $$
declare
  v_id    uuid;
  v_ordre integer;
  v_valeur text;
begin
  if not exists (
    select 1
    from unnest(coalesce(p_telephones, '{}') || coalesce(p_emails, '{}')) as v(valeur)
    where nullif(btrim(v.valeur), '') is not null
  ) then
    raise exception 'Indiquez au moins un téléphone ou un email.' using errcode = '22023';
  end if;

  insert into public.contact (
    nom, lieu_rencontre, date_rencontre, raison_rencontre,
    visibilite, partenaire, conditions, notes
  )
  values (
    btrim(p_nom), btrim(p_lieu_rencontre), coalesce(p_date_rencontre, current_date),
    nullif(btrim(p_raison_rencontre), ''),
    p_visibilite, coalesce(p_partenaire, false),
    nullif(btrim(p_conditions), ''), nullif(btrim(p_notes), '')
  )
  returning id_contact into v_id;

  if nullif(btrim(p_organisation), '') is not null then
    insert into public.contact_organisation (id_contact, organisation, poste, principale)
    values (v_id, btrim(p_organisation), nullif(btrim(p_poste), ''), true);
  end if;

  v_ordre := 0;
  foreach v_valeur in array coalesce(p_telephones, '{}') loop
    if nullif(btrim(v_valeur), '') is not null then
      v_ordre := v_ordre + 1;
      insert into public.coordonnee_contact (id_contact, type, valeur, principal)
      values (v_id, 'TELEPHONE', btrim(v_valeur), v_ordre = 1);
    end if;
  end loop;

  v_ordre := 0;
  foreach v_valeur in array coalesce(p_emails, '{}') loop
    if nullif(btrim(v_valeur), '') is not null then
      v_ordre := v_ordre + 1;
      insert into public.coordonnee_contact (id_contact, type, valeur, principal)
      values (v_id, 'EMAIL', lower(btrim(v_valeur)), v_ordre = 1);
    end if;
  end loop;

  return v_id;
end;
$$;
