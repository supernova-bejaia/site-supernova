-- Mon compte : chaque membre du Noyau consulte et modifie ses propres
-- informations (prénom, nom, email de contact, téléphone, études).
--
-- Seule sa propre fiche, jamais celle d'un autre. L'email de contact est
-- celui de la fiche (lu par la direction) ; l'email de connexion du compte
-- ne change pas ici.

-- ---------- Lecture : mon_profil renvoie aussi mes coordonnées ----------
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
    'email', p.email,
    'tel', p.tel,
    'etablissement', p.etablissement,
    'filiere', p.filiere,
    'annee', p.annee,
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

-- ---------- Écriture : ma fiche seulement ----------
-- Mêmes vérifications que le formulaire Orbite ; les études et le
-- téléphone sont facultatifs (vides : effacés).
create or replace function public.modifier_mon_profil(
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
  v_moi           uuid := public.ma_personne();
  v_prenom        text := btrim(coalesce(p_prenom, ''));
  v_nom           text := btrim(coalesce(p_nom, ''));
  v_email         text := lower(btrim(coalesce(p_email, '')));
  v_tel           text := nullif(btrim(coalesce(p_tel, '')), '');
  v_etablissement text := nullif(btrim(coalesce(p_etablissement, '')), '');
  v_filiere       text := nullif(btrim(coalesce(p_filiere, '')), '');
  v_annee         text := nullif(btrim(coalesce(p_annee, '')), '');
begin
  if v_moi is null or not public.je_suis_membre() then
    raise exception 'Seuls les membres du Noyau modifient leur fiche ici.' using errcode = '42501';
  end if;

  if v_prenom = '' or length(v_prenom) > 100 then
    raise exception 'Indiquez votre prénom (100 caractères au plus).' using errcode = '22023';
  end if;
  if v_nom = '' or length(v_nom) > 100 then
    raise exception 'Indiquez votre nom (100 caractères au plus).' using errcode = '22023';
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
    where id_personne = v_moi;
  exception when unique_violation then
    raise exception 'Cet email est déjà enregistré pour une autre personne.' using errcode = '22023';
  end;
end;
$$;

revoke all on function public.modifier_mon_profil(text, text, text, text, text, text, text) from public, anon;
grant execute on function public.modifier_mon_profil(text, text, text, text, text, text, text) to authenticated;
