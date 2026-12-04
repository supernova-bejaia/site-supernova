-- ANNULATION de la migration 20261204140000_audit_securite.sql.
--
-- À n'utiliser que si cette migration pose un problème en ligne : elle
-- remet la base exactement dans l'état d'avant (vérifié par
-- `node scripts/tests-base/annulation.mjs`). Ce fichier n'est pas dans
-- supabase/migrations/ : il ne s'applique jamais tout seul. Pour l'utiliser,
-- le coller dans l'éditeur SQL de Supabase.
--
-- Le site fonctionne avec ou sans la migration : annuler le code (Vercel)
-- n'oblige pas à annuler la base, et inversement.
--
-- Rien n'est perdu : la migration n'a modifié aucune donnée, sauf le
-- compteur des inscriptions (une heure d'historique, supprimé ici) et le
-- nom « Contact retiré du carnet » des partenaires dont le contact a été
-- supprimé entre-temps (il reste, l'événement garde son partenaire).
begin;

-- 7. Contact supprimé du carnet : retour au refus de suppression.
drop trigger if exists contact_garder_partenaires on public.contact;
drop function if exists public.contact_supprime_garder_partenaires();

-- 6. Partenaires : règles d'avant.
drop policy "Partenaires : modification par qui peut modifier l'evenement" on public.partenaire_evenement;
drop policy "Partenaires : retrait par qui peut modifier l'evenement" on public.partenaire_evenement;
create policy "Partenaires : modification par qui peut modifier l'evenement"
  on public.partenaire_evenement for update to authenticated
  using (public.peut_modifier_evenement(id_evenement))
  with check (
    public.peut_modifier_evenement(id_evenement)
    and (id_contact is null or public.peut_voir_contact(id_contact))
  );

create policy "Partenaires : retrait par qui peut modifier l'evenement"
  on public.partenaire_evenement for delete to authenticated
  using (public.peut_modifier_evenement(id_evenement));

-- 3, 4, 5. Fonctions d'inscription : versions d'avant (copiées des migrations
-- 20261127111555_evenements.sql et 20261203213146_renouvellement_orbite.sql).
create or replace function public.trouver_ou_creer_personne(
  p_nom    text,
  p_prenom text,
  p_email  text,
  p_tel    text
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_nom         text := btrim(coalesce(p_nom, ''));
  v_prenom      text := btrim(coalesce(p_prenom, ''));
  v_email       text := lower(btrim(coalesce(p_email, '')));
  v_tel         text := nullif(btrim(coalesce(p_tel, '')), '');
  v_id_personne uuid;
begin
  -- Mêmes vérifications que inscrire_orbite (le téléphone est ici facultatif).
  if v_nom = '' or length(v_nom) > 100 then
    raise exception 'CHAMP_INVALIDE:nom' using errcode = '22023';
  end if;
  if v_prenom = '' or length(v_prenom) > 100 then
    raise exception 'CHAMP_INVALIDE:prenom' using errcode = '22023';
  end if;
  if length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'CHAMP_INVALIDE:email' using errcode = '22023';
  end if;
  if v_tel is not null and v_tel !~ '^[0-9+ ().-]{6,30}$' then
    raise exception 'CHAMP_INVALIDE:tel' using errcode = '22023';
  end if;

  -- Création si l'email est inconnu ; sinon, rien n'est touché.
  insert into public.personne (nom, prenom, email, tel)
  values (v_nom, v_prenom, v_email, v_tel)
  on conflict (lower(email)) do nothing;

  select p.id_personne into v_id_personne
  from public.personne p
  where lower(p.email) = v_email;

  return v_id_personne;
end;
$$;

create or replace function public.inscrire_evenement(
  p_id_evenement     uuid,
  p_nom              text,
  p_prenom           text,
  p_email            text,
  p_tel              text    default null,
  p_rejoindre_orbite boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id_personne uuid;
begin
  perform 1
  from public.evenement e
  where e.id_evenement = p_id_evenement
    and e.statut = 'PUBLIE'
    and e.published_at is not null
    and e.inscription_requise
    and coalesce(e.fin, e.debut) > now();

  if not found then
    raise exception 'INSCRIPTIONS_FERMEES' using errcode = 'P0001';
  end if;

  v_id_personne := public.trouver_ou_creer_personne(p_nom, p_prenom, p_email, p_tel);

  insert into public.inscription_evenement as i (id_evenement, id_personne, statut, origine)
  values (p_id_evenement, v_id_personne, 'INSCRIT', 'FORMULAIRE')
  on conflict (id_evenement, id_personne) do update
    set statut = 'INSCRIT'
    where i.statut = 'DESISTE';

  if coalesce(p_rejoindre_orbite, false) then
    insert into public.adhesion (id_personne, id_saison, type)
    select v_id_personne, s.id_saison, 'ORBITE'
    from public.saison s
    where s.statut = 'ACTIVE'
    on conflict (id_personne, id_saison) do nothing;
  end if;
end;
$$;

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

-- 2 et 1. Plus utilisés par personne.
drop function public.texte_propre(text);
drop schema prive cascade;

-- L'historique des migrations de Supabase ne doit plus la compter comme
-- appliquée (sinon elle ne serait jamais réappliquée).
delete from supabase_migrations.schema_migrations where version = '20261204140000';

commit;
