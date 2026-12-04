-- Le Président et le Chief Supervisor (niveau 3 et plus) corrigent la
-- fiche de n'importe quelle personne : prénom, nom, email, téléphone et
-- études. Les autres membres ne modifient que leur propre fiche (prénom,
-- nom, études : modifier_mon_profil).
--
-- modifier_coordonnees (email et téléphone seulement) reste en place tant
-- que la version en ligne du site l'utilise ; elle sera retirée ensuite.

-- ---------- Lecture de la fiche à corriger ----------
create or replace function public.fiche_a_modifier(p_personne uuid)
returns table (
  prenom text, nom text, email text, tel text,
  etablissement text, filiere text, annee text
)
language plpgsql
stable
security definer
set search_path to ''
as $$
begin
  if public.mon_niveau() < 3 then
    raise exception 'Seuls le Président et le Chief Supervisor modifient une fiche.'
      using errcode = '42501';
  end if;

  return query
  select p.prenom, p.nom, p.email, p.tel, p.etablissement, p.filiere, p.annee
  from public.personne p
  where p.id_personne = p_personne;
end;
$$;

-- ---------- Enregistrement ----------
create or replace function public.modifier_fiche_personne(
  p_personne uuid,
  p_prenom text,
  p_nom text,
  p_email text,
  p_tel text,
  p_etablissement text,
  p_filiere text,
  p_annee text
)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_prenom        text := btrim(coalesce(p_prenom, ''));
  v_nom           text := btrim(coalesce(p_nom, ''));
  v_email         text := lower(btrim(coalesce(p_email, '')));
  v_tel           text := nullif(btrim(coalesce(p_tel, '')), '');
  v_etablissement text := nullif(btrim(coalesce(p_etablissement, '')), '');
  v_filiere       text := nullif(btrim(coalesce(p_filiere, '')), '');
  v_annee         text := nullif(btrim(coalesce(p_annee, '')), '');
begin
  if public.mon_niveau() < 3 then
    raise exception 'Seuls le Président et le Chief Supervisor modifient une fiche.'
      using errcode = '42501';
  end if;

  if v_prenom = '' or length(v_prenom) > 100 then
    raise exception 'Indiquez le prénom (100 caractères au plus).' using errcode = '22023';
  end if;
  if v_nom = '' or length(v_nom) > 100 then
    raise exception 'Indiquez le nom (100 caractères au plus).' using errcode = '22023';
  end if;
  if length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Cet email n''est pas valide.' using errcode = '22023';
  end if;
  if v_tel is not null and v_tel !~ '^[0-9+ ().-]{6,30}$' then
    raise exception 'Ce numéro de téléphone n''est pas valide.' using errcode = '22023';
  end if;
  if length(v_etablissement) > 150 or length(v_filiere) > 150 or length(v_annee) > 60 then
    raise exception 'Une information d''études est trop longue.' using errcode = '22023';
  end if;

  begin
    update public.personne
    set prenom = v_prenom,
        nom = v_nom,
        email = v_email,
        tel = v_tel,
        etablissement = v_etablissement,
        filiere = v_filiere,
        annee = v_annee,
        updated_at = now()
    where id_personne = p_personne;
  exception when unique_violation then
    raise exception 'Cet email est déjà enregistré pour une autre personne.' using errcode = '22023';
  end;

  if not found then
    raise exception 'Fiche introuvable.' using errcode = '22023';
  end if;
end;
$$;

revoke all on function public.fiche_a_modifier(uuid) from public, anon;
revoke all on function public.modifier_fiche_personne(uuid, text, text, text, text, text, text, text) from public, anon;
grant execute on function public.fiche_a_modifier(uuid) to authenticated;
grant execute on function public.modifier_fiche_personne(uuid, text, text, text, text, text, text, text) to authenticated;
