-- Audit de sécurité du 4 décembre 2026 (voir SECURITE.md) : corrections de
-- la base, vérifiées par supabase/tests/.
--
-- 1. Formulaires publics : limite des inscriptions en masse. Les fonctions
--    inscrire_orbite et inscrire_evenement sont appelables par n'importe
--    qui avec la clé publique, sans passer par le site (le champ piège du
--    formulaire ne les protège pas). Désormais :
--      - une même adresse email : 5 envois par heure au plus (par
--        formulaire, et par événement) ;
--      - tout le site : 300 inscriptions par tranche de 10 minutes au plus,
--        pour qu'un robot ne puisse pas remplir la base (et la bloquer).
--    Au-delà : erreur TROP_DE_DEMANDES, le site affiche « réessayez plus
--    tard ». Le compteur ne garde qu'une empreinte de l'email, une heure.
--
-- 2. Données piégées : un nom, un prénom ou une information d'études qui
--    contient un caractère de contrôle (saut de ligne, tabulation…) est
--    refusé ; les caractères invisibles de mise en forme (retournement du
--    sens du texte, espaces de largeur nulle) sont retirés. Mêmes règles
--    pour ajouter_participant (par trouver_ou_creer_personne).
--
-- 3. Partenaires d'un événement : un lien vers un contact privé que l'on ne
--    voit pas ne peut plus être modifié ni supprimé « en aveugle » (une
--    requête sans filtre le touchait, et révélait son existence).
--
-- 4. Carnet : un contact lié comme partenaire d'un événement (sans nom
--    d'organisation) pouvait ne plus se supprimer. Le lien garde désormais
--    la mention « Contact retiré du carnet », sans rien révéler du contact.
--
-- Les deux fonctions publiques gardent exactement leurs paramètres et leurs
-- droits (create or replace) : la version en ligne du site fonctionne
-- avant comme après cette migration.

-- ---------------------------------------------------------------------
-- 1. Compteur des inscriptions, hors de portée du site
-- Le schéma « prive » n'est pas exposé par l'API de Supabase, et les
-- rôles du site n'y ont aucun droit.
-- ---------------------------------------------------------------------
create schema if not exists prive;
revoke all on schema prive from public, anon, authenticated;

create table prive.tentative_inscription (
  cle    text not null,                     -- formulaire + empreinte de l'email
  moment timestamptz not null default now()
);

create index tentative_inscription_moment on prive.tentative_inscription (moment);
create index tentative_inscription_cle on prive.tentative_inscription (cle, moment);

revoke all on table prive.tentative_inscription from public, anon, authenticated;

-- Appelée par les fonctions d'inscription (SECURITY DEFINER), jamais par
-- le site. Lève TROP_DE_DEMANDES si une limite est atteinte, sinon note
-- la tentative (elle ne compte que si l'inscription aboutit).
create or replace function prive.limiter_inscription(p_formulaire text, p_email text)
returns void
language plpgsql
set search_path = ''
as $$
declare
  -- ponytail: limites fixes, à ajuster ici si un événement attire plus de
  -- 300 inscriptions en 10 minutes.
  c_par_email   constant integer := 5;     -- par heure
  c_tout_le_site constant integer := 300;  -- par 10 minutes
  v_cle text := p_formulaire || ':'
    || encode(sha256(convert_to(lower(btrim(coalesce(p_email, ''))), 'UTF8')), 'hex');
begin
  delete from prive.tentative_inscription t
  where t.moment < now() - interval '1 hour';

  if (select count(*) from prive.tentative_inscription t
      where t.moment > now() - interval '10 minutes') >= c_tout_le_site
  or (select count(*) from prive.tentative_inscription t
      where t.cle = v_cle and t.moment > now() - interval '1 hour') >= c_par_email then
    raise exception 'TROP_DE_DEMANDES' using errcode = 'P0001';
  end if;

  insert into prive.tentative_inscription (cle) values (v_cle);
end;
$$;

revoke all on function prive.limiter_inscription(text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. Nettoyage d'un texte saisi dans un formulaire : sans espaces autour,
-- sans caractères invisibles de mise en forme. Les caractères de contrôle
-- restent, pour être refusés par l'appelant.
-- ---------------------------------------------------------------------
create or replace function public.texte_propre(p_texte text)
returns text
language sql
immutable
set search_path = ''
as $$
  select btrim(regexp_replace(coalesce(p_texte, ''),
    '[­​-‏‪-‮⁠-⁤⁦-⁩﻿]', '', 'g'));
$$;

comment on function public.texte_propre is
  'Interne : retire les espaces autour et les caractères invisibles de mise en forme.';

revoke all on function public.texte_propre(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. inscrire_orbite : version du 3 décembre (renouvellement_orbite),
-- plus le nettoyage, le refus des caractères de contrôle et la limite.
-- ---------------------------------------------------------------------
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
  v_nom           text := public.texte_propre(p_nom);
  v_prenom        text := public.texte_propre(p_prenom);
  v_email         text := lower(btrim(coalesce(p_email, '')));
  v_tel           text := btrim(coalesce(p_tel, ''));
  v_etablissement text := public.texte_propre(p_etablissement);
  v_filiere       text := public.texte_propre(p_filiere);
  v_annee         text := public.texte_propre(p_annee);
  v_attentes      text := nullif(btrim(coalesce(p_attentes, '')), '');
  v_consentement  boolean := coalesce(p_consentement_newsletter, false);
  v_centres       uuid[] := coalesce(p_centres_interet, '{}');
  v_id_saison     uuid;
  v_id_personne   uuid;
  v_id_adhesion   uuid;
begin
  -- 1. Vérifications (le site les fait aussi, mais la base ne fait confiance à personne)
  if v_nom = '' or length(v_nom) > 100 or v_nom ~ '[[:cntrl:]]' then
    raise exception 'CHAMP_INVALIDE:nom' using errcode = '22023';
  end if;
  if v_prenom = '' or length(v_prenom) > 100 or v_prenom ~ '[[:cntrl:]]' then
    raise exception 'CHAMP_INVALIDE:prenom' using errcode = '22023';
  end if;
  if length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'CHAMP_INVALIDE:email' using errcode = '22023';
  end if;
  if v_tel !~ '^[0-9+ ().-]{6,30}$' then
    raise exception 'CHAMP_INVALIDE:tel' using errcode = '22023';
  end if;
  if v_etablissement = '' or length(v_etablissement) > 150 or v_etablissement ~ '[[:cntrl:]]' then
    raise exception 'CHAMP_INVALIDE:etablissement' using errcode = '22023';
  end if;
  if v_filiere = '' or length(v_filiere) > 150 or v_filiere ~ '[[:cntrl:]]' then
    raise exception 'CHAMP_INVALIDE:filiere' using errcode = '22023';
  end if;
  if v_annee = '' or length(v_annee) > 60 or v_annee ~ '[[:cntrl:]]' then
    raise exception 'CHAMP_INVALIDE:annee' using errcode = '22023';
  end if;
  if length(v_attentes) > 2000 then
    raise exception 'CHAMP_INVALIDE:attentes' using errcode = '22023';
  end if;
  if coalesce(array_length(v_centres, 1), 0) > 30 then
    raise exception 'CHAMP_INVALIDE:centres_interet' using errcode = '22023';
  end if;

  -- 1 bis. Inscriptions en masse
  perform prive.limiter_inscription('orbite', v_email);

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

-- ---------------------------------------------------------------------
-- 4. trouver_ou_creer_personne (inscription à un événement, ajout d'un
-- participant par l'équipe) : même nettoyage, mêmes refus.
-- ---------------------------------------------------------------------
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
  v_nom         text := public.texte_propre(p_nom);
  v_prenom      text := public.texte_propre(p_prenom);
  v_email       text := lower(btrim(coalesce(p_email, '')));
  v_tel         text := nullif(btrim(coalesce(p_tel, '')), '');
  v_id_personne uuid;
begin
  if v_nom = '' or length(v_nom) > 100 or v_nom ~ '[[:cntrl:]]' then
    raise exception 'CHAMP_INVALIDE:nom' using errcode = '22023';
  end if;
  if v_prenom = '' or length(v_prenom) > 100 or v_prenom ~ '[[:cntrl:]]' then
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

-- ---------------------------------------------------------------------
-- 5. inscrire_evenement : version du 27 novembre, plus la limite.
-- ---------------------------------------------------------------------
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

  perform prive.limiter_inscription('evenement:' || p_id_evenement, p_email);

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

-- ---------------------------------------------------------------------
-- 6. Partenaires : modifier ou retirer un lien demande aussi de le voir.
-- ---------------------------------------------------------------------
drop policy "Partenaires : modification par qui peut modifier l'evenement" on public.partenaire_evenement;
create policy "Partenaires : modification par qui peut modifier l'evenement"
  on public.partenaire_evenement for update to authenticated
  using (
    public.peut_modifier_evenement(id_evenement)
    and (id_contact is null or public.peut_voir_contact(id_contact))
  )
  with check (
    public.peut_modifier_evenement(id_evenement)
    and (id_contact is null or public.peut_voir_contact(id_contact))
  );

drop policy "Partenaires : retrait par qui peut modifier l'evenement" on public.partenaire_evenement;
create policy "Partenaires : retrait par qui peut modifier l'evenement"
  on public.partenaire_evenement for delete to authenticated
  using (
    public.peut_modifier_evenement(id_evenement)
    and (id_contact is null or public.peut_voir_contact(id_contact))
  );

-- ---------------------------------------------------------------------
-- 7. Contact supprimé du carnet : ses liens de partenaire restent valides.
-- SECURITY DEFINER : le référent qui supprime son contact n'a pas
-- forcément le droit de modifier l'événement.
-- ---------------------------------------------------------------------
create or replace function public.contact_supprime_garder_partenaires()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.partenaire_evenement pe
  set organisation = 'Contact retiré du carnet'
  where pe.id_contact = old.id_contact
    and pe.organisation is null;
  return old;
end;
$$;

revoke all on function public.contact_supprime_garder_partenaires() from public, anon, authenticated;

create trigger contact_garder_partenaires
  before delete on public.contact
  for each row
  execute function public.contact_supprime_garder_partenaires();
