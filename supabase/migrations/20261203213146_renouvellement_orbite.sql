-- Renouvellement des adhésions Orbite, et partage de ce qu'on modifie
-- soi-même / ce que la direction modifie sur une fiche.
--
-- 1. Une adhésion Orbite est reconduite une seule fois automatiquement :
--      saison N    : inscription (formulaire)      -> ACTIVE
--      saison N+1  : reconduite automatiquement     -> ACTIVE, reconduite
--      saison N+2  : en attente de renouvellement   -> SUSPENDUE
--    Le renouvellement passe par le formulaire Orbite (établissement,
--    filière, année) : l'adhésion suspendue redevient ACTIVE, comme une
--    inscription directe (et pourra donc être reconduite une fois).
--    Le déclencheur s'exécute quand une saison devient ACTIVE.
--
-- 2. Les coordonnées (email, téléphone) d'une fiche ne sont jamais changées
--    par un formulaire public, ni par la personne elle-même : elles passent
--    par la direction (Président, Chief Supervisor).

-- ---------- 1. Adhésion : reconduite et statut SUSPENDUE ----------
alter table public.adhesion
  add column reconduite boolean not null default false;

comment on column public.adhesion.reconduite is
  'Vrai si l''adhésion a été créée automatiquement à partir de celle de la saison précédente (reconduction à usage unique).';

alter table public.adhesion drop constraint adhesion_statut_check;
alter table public.adhesion add constraint adhesion_statut_check
  check (statut = any (array['ACTIVE'::text, 'SUSPENDUE'::text, 'CLOTUREE'::text]));

-- ---------- 2. Déclencheur : ouverture d'une saison ----------
create or replace function public.reconduire_adhesions_orbite()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_precedente uuid;
begin
  -- Une saison déjà active qu'on remet à ACTIVE : rien à faire.
  if tg_op = 'UPDATE' and old.statut = 'ACTIVE' then
    return new;
  end if;

  -- Saison précédente : la plus récente avant celle qui s'ouvre.
  select s.id_saison into v_precedente
  from public.saison s
  where s.id_saison <> new.id_saison
    and s.date_debut <= new.date_debut
  order by s.date_debut desc
  limit 1;

  if v_precedente is null then
    return new;
  end if;

  -- Adhésions Orbite actives de la saison précédente :
  --   inscription directe -> reconduite (ACTIVE) ;
  --   déjà reconduite     -> en attente de renouvellement (SUSPENDUE).
  -- Une adhésion suspendue jamais renouvelée n'est pas reprise.
  with nouvelles as (
    insert into public.adhesion as a
      (id_personne, id_saison, type, statut, reconduite, attentes,
       consentement_newsletter, date_consentement_newsletter)
    select ancienne.id_personne, new.id_saison, 'ORBITE',
           case when ancienne.reconduite then 'SUSPENDUE' else 'ACTIVE' end,
           not ancienne.reconduite,
           ancienne.attentes,
           ancienne.consentement_newsletter,
           ancienne.date_consentement_newsletter
    from public.adhesion ancienne
    where ancienne.id_saison = v_precedente
      and ancienne.type = 'ORBITE'
      and ancienne.statut = 'ACTIVE'
    on conflict (id_personne, id_saison) do nothing
    returning a.id_adhesion, a.id_personne
  )
  -- Centres d'intérêt recopiés.
  insert into public.interet_adhesion (id_adhesion, id_centre_interet)
  select n.id_adhesion, ia.id_centre_interet
  from nouvelles n
  join public.adhesion ancienne
    on ancienne.id_personne = n.id_personne and ancienne.id_saison = v_precedente
  join public.interet_adhesion ia on ia.id_adhesion = ancienne.id_adhesion;

  return new;
end;
$$;

revoke all on function public.reconduire_adhesions_orbite() from public, anon, authenticated;

create trigger saison_ouverte_reconduire_orbite
  after insert or update of statut on public.saison
  for each row
  when (new.statut = 'ACTIVE')
  execute function public.reconduire_adhesions_orbite();

-- ---------- 3. Formulaire Orbite : renouvelle une adhésion suspendue ----------
-- Identique à la version précédente, sauf l'étape 4 : une adhésion
-- SUSPENDUE de la saison redevient ACTIVE (inscription directe).
create or replace function public.inscrire_orbite(
  p_nom text, p_prenom text, p_email text, p_tel text,
  p_etablissement text, p_filiere text, p_annee text,
  p_centres_interet uuid[] default '{}'::uuid[],
  p_attentes text default null::text,
  p_consentement_newsletter boolean default false
)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_nom           text := btrim(coalesce(p_nom, ''));
  v_prenom        text := btrim(coalesce(p_prenom, ''));
  v_email         text := lower(btrim(coalesce(p_email, '')));
  v_tel           text := btrim(coalesce(p_tel, ''));
  v_etablissement text := btrim(coalesce(p_etablissement, ''));
  v_filiere       text := btrim(coalesce(p_filiere, ''));
  v_annee         text := btrim(coalesce(p_annee, ''));
  v_attentes      text := nullif(btrim(coalesce(p_attentes, '')), '');
  v_consentement  boolean := coalesce(p_consentement_newsletter, false);
  v_centres       uuid[] := coalesce(p_centres_interet, '{}');
  v_id_saison     uuid;
  v_id_personne   uuid;
  v_id_adhesion   uuid;
begin
  -- 1. Vérifications (le site les fait aussi, mais la base ne fait confiance à personne)
  if v_nom = '' or length(v_nom) > 100 then
    raise exception 'CHAMP_INVALIDE:nom' using errcode = '22023';
  end if;
  if v_prenom = '' or length(v_prenom) > 100 then
    raise exception 'CHAMP_INVALIDE:prenom' using errcode = '22023';
  end if;
  if length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'CHAMP_INVALIDE:email' using errcode = '22023';
  end if;
  if v_tel !~ '^[0-9+ ().-]{6,30}$' then
    raise exception 'CHAMP_INVALIDE:tel' using errcode = '22023';
  end if;
  if v_etablissement = '' or length(v_etablissement) > 150 then
    raise exception 'CHAMP_INVALIDE:etablissement' using errcode = '22023';
  end if;
  if v_filiere = '' or length(v_filiere) > 150 then
    raise exception 'CHAMP_INVALIDE:filiere' using errcode = '22023';
  end if;
  if v_annee = '' or length(v_annee) > 60 then
    raise exception 'CHAMP_INVALIDE:annee' using errcode = '22023';
  end if;
  if length(v_attentes) > 2000 then
    raise exception 'CHAMP_INVALIDE:attentes' using errcode = '22023';
  end if;
  if coalesce(array_length(v_centres, 1), 0) > 30 then
    raise exception 'CHAMP_INVALIDE:centres_interet' using errcode = '22023';
  end if;

  -- 2. Saison active
  select s.id_saison into v_id_saison
  from public.saison s
  where s.statut = 'ACTIVE';

  if v_id_saison is null then
    raise exception 'AUCUNE_SAISON_ACTIVE' using errcode = 'P0001';
  end if;

  -- 3. Personne : création, ou, si l'email existe déjà, mise à jour des
  --    seules informations d'études. Le nom, le prénom, l'email et le
  --    téléphone d'une fiche existante ne sont jamais modifiés ici.
  insert into public.personne as p
    (nom, prenom, email, tel, etablissement, filiere, annee)
  values
    (v_nom, v_prenom, v_email, v_tel, v_etablissement, v_filiere, v_annee)
  on conflict (lower(email)) do update
    set etablissement = excluded.etablissement,
        filiere       = excluded.filiere,
        annee         = excluded.annee,
        updated_at    = now()
  returning p.id_personne into v_id_personne;

  -- 4. Adhésion de la saison : création en ORBITE, ou mise à jour.
  --    Le type n'est jamais modifié ici ; le statut seulement pour
  --    renouveler une adhésion SUSPENDUE (elle redevient ACTIVE, comme une
  --    inscription directe).
  insert into public.adhesion as a
    (id_personne, id_saison, type, attentes,
     consentement_newsletter, date_consentement_newsletter)
  values
    (v_id_personne, v_id_saison, 'ORBITE', v_attentes,
     v_consentement, case when v_consentement then now() end)
  on conflict (id_personne, id_saison) do update
    set attentes                     = excluded.attentes,
        consentement_newsletter      = excluded.consentement_newsletter,
        date_consentement_newsletter = case
          when not excluded.consentement_newsletter then null
          when a.consentement_newsletter then a.date_consentement_newsletter
          else now()
        end,
        statut     = case when a.statut = 'SUSPENDUE' then 'ACTIVE' else a.statut end,
        reconduite = case when a.statut = 'SUSPENDUE' then false else a.reconduite end,
        date_debut = case when a.statut = 'SUSPENDUE' then current_date else a.date_debut end
  returning a.id_adhesion into v_id_adhesion;

  -- 5. Centres d'intérêt : on remplace la sélection précédente.
  --    Les identifiants inconnus sont simplement ignorés.
  delete from public.interet_adhesion ia
  where ia.id_adhesion = v_id_adhesion;

  insert into public.interet_adhesion (id_adhesion, id_centre_interet)
  select v_id_adhesion, ci.id_centre_interet
  from public.centre_interet ci
  where ci.id_centre_interet = any (v_centres);
end;
$$;

-- ---------- 4. Mon compte : prénom, nom et études seulement ----------
drop function public.modifier_mon_profil(text, text, text, text, text, text, text);

create function public.modifier_mon_profil(
  p_prenom text,
  p_nom text,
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
  if length(v_etablissement) > 150 or length(v_filiere) > 150 or length(v_annee) > 60 then
    raise exception 'Une information d''études est trop longue.' using errcode = '22023';
  end if;

  update public.personne
  set prenom = v_prenom,
      nom = v_nom,
      etablissement = v_etablissement,
      filiere = v_filiere,
      annee = v_annee,
      updated_at = now()
  where id_personne = v_moi;
end;
$$;

revoke all on function public.modifier_mon_profil(text, text, text, text, text) from public, anon;
grant execute on function public.modifier_mon_profil(text, text, text, text, text) to authenticated;

-- ---------- 5. Coordonnées d'une fiche : direction seulement ----------
create or replace function public.modifier_coordonnees(
  p_personne uuid,
  p_email text,
  p_tel text
)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_tel   text := nullif(btrim(coalesce(p_tel, '')), '');
begin
  if public.mon_niveau() < 3 then
    raise exception 'Seuls le Président et le Chief Supervisor modifient les coordonnées.'
      using errcode = '42501';
  end if;

  if length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Cet email n''est pas valide.' using errcode = '22023';
  end if;
  if v_tel is not null and v_tel !~ '^[0-9+ ().-]{6,30}$' then
    raise exception 'Ce numéro de téléphone n''est pas valide.' using errcode = '22023';
  end if;

  begin
    update public.personne
    set email = v_email,
        tel = v_tel,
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

revoke all on function public.modifier_coordonnees(uuid, text, text) from public, anon;
grant execute on function public.modifier_coordonnees(uuid, text, text) to authenticated;
