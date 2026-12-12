-- =====================================================================
-- Supernova — Migration : inviter un membre depuis la rubrique Équipe
--
-- Avant : le compte d'un membre se créait à la main dans Supabase (compte,
-- fiche, adhésion, acces_admin). Désormais : la direction l'invite depuis
-- l'espace équipe, et la base fait tout en une seule opération.
--
--   1. invitation, acces_retire : les invitations en attente et les accès
--                                 retirés
--   2. acces_personne()         : où en est l'accès d'une personne
--      etat_compte()            : un email a-t-il déjà un compte ?
--      compte_jamais_utilise()  : un compte oublié, à refaire
--   3. inviter_membre()         : personne + adhésion NOYAU + département
--                                 + acces_admin, tout ou rien
--   4. invitations_en_attente() : les invités qui ne sont pas encore entrés
--      accepter_invitation()    : l'invité a choisi son mot de passe
--   5. retirer_acces(), rendre_acces()
--
-- Toutes ces fonctions, sauf accepter_invitation(), sont réservées à la
-- direction (niveau 3 et plus) et vérifient elles-mêmes le niveau du compte
-- connecté.
--
-- Ce que cette migration ne fait PAS : créer ou bloquer un compte de
-- connexion. C'est le rôle de Supabase Auth, appelé par le serveur du site
-- (src/lib/supabase/administration.js). Aucune fonction existante n'est
-- modifiée : retirer un accès, c'est toujours retirer la ligne de
-- acces_admin.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. INVITATION et ACCES_RETIRE
-- invitation : une ligne par invité qui n'a pas encore choisi son mot de
-- passe ; elle disparaît quand il l'a fait.
-- acces_retire : la ligne de acces_admin est déplacée ici quand un accès est
-- retiré ; on sait ainsi quel compte rouvrir si l'accès est rendu.
-- ---------------------------------------------------------------------
create table public.invitation (
  id_utilisateur uuid primary key references auth.users (id) on delete cascade,
  invite_par     uuid references public.personne (id_personne) on delete set null,
  invite_le      timestamptz not null default now()
);

create index invitation_invite_par_idx on public.invitation (invite_par);

comment on table public.invitation is
  'Invitations en attente : comptes créés par la direction dont le mot de passe n''est pas encore choisi.';

create table public.acces_retire (
  id_utilisateur uuid primary key references auth.users (id) on delete cascade,
  id_personne    uuid not null unique references public.personne (id_personne) on delete cascade,
  note           text,          -- reprise de acces_admin
  retire_par     uuid references public.personne (id_personne) on delete set null,
  retire_le      timestamptz not null default now()
);

create index acces_retire_retire_par_idx on public.acces_retire (retire_par);

comment on table public.acces_retire is
  'Comptes dont l''accès à l''espace équipe a été retiré. La fiche et ce que la personne a créé restent.';

-- Comme acces_admin : RLS activée, aucune règle, aucun droit. Les deux
-- tables ne se lisent et ne s'écrivent que par les fonctions ci-dessous.
alter table public.invitation   enable row level security;
alter table public.acces_retire enable row level security;
revoke all on table public.invitation, public.acces_retire from anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. Où en est l'accès d'une personne, ou d'un email ?
-- ---------------------------------------------------------------------

create or replace function public.acces_personne(p_personne uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_acces public.acces_admin;
begin
  if public.mon_niveau() < 3 then
    raise exception 'Seuls le Président et le Chief Supervisor gèrent les accès.' using errcode = '42501';
  end if;

  select a.* into v_acces from public.acces_admin a where a.id_personne = p_personne;
  if found then
    return case
      when v_acces.proprietaire then 'PROPRIETAIRE'
      when exists (select 1 from public.invitation i where i.id_utilisateur = v_acces.id_utilisateur) then 'EN_ATTENTE'
      else 'ACTIF'
    end;
  end if;

  if exists (select 1 from public.acces_retire r where r.id_personne = p_personne) then
    return 'RETIRE';
  end if;
  return 'AUCUN';
end;
$$;

comment on function public.acces_personne is
  'Accès d''une personne à l''espace équipe : PROPRIETAIRE, ACTIF, EN_ATTENTE, RETIRE ou AUCUN (direction).';

-- L'email est cherché dans les comptes ET dans les fiches : une personne
-- peut se connecter avec une autre adresse que celle de sa fiche.
create or replace function public.etat_compte(p_email text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_email       text := lower(btrim(coalesce(p_email, '')));
  v_utilisateur uuid;
  v_personne    uuid;
  v_etat        text;
begin
  if public.mon_niveau() < 3 then
    raise exception 'Seuls le Président et le Chief Supervisor gèrent les accès.' using errcode = '42501';
  end if;

  select u.id into v_utilisateur from auth.users u where lower(u.email) = v_email limit 1;

  select coalesce(
    (select a.id_personne from public.acces_admin a where a.id_utilisateur = v_utilisateur),
    (select r.id_personne from public.acces_retire r where r.id_utilisateur = v_utilisateur),
    (select p.id_personne from public.personne p where lower(p.email) = v_email)
  ) into v_personne;

  v_etat := public.acces_personne(v_personne);
  if v_etat <> 'AUCUN' then return v_etat; end if;
  return case when v_utilisateur is null then 'LIBRE' else 'COMPTE_SANS_ACCES' end;
end;
$$;

comment on function public.etat_compte is
  'Un email peut-il être invité ? LIBRE, COMPTE_SANS_ACCES, ou l''accès de la personne (voir acces_personne). Direction.';

-- Un compte créé mais jamais confirmé, jamais utilisé et sans accès ne
-- contient rien : le serveur du site le supprime et le refait, plutôt que de
-- reprendre un compte dont quelqu'un d'autre a pu choisir le mot de passe.
create or replace function public.compte_jamais_utilise(p_email text)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.mon_niveau() < 3 then
    raise exception 'Seuls le Président et le Chief Supervisor gèrent les accès.' using errcode = '42501';
  end if;
  return (
    select u.id from auth.users u
    where lower(u.email) = lower(btrim(coalesce(p_email, '')))
      and u.last_sign_in_at is null
      and u.email_confirmed_at is null
      and not exists (select 1 from public.acces_admin a where a.id_utilisateur = u.id)
      and not exists (select 1 from public.acces_retire r where r.id_utilisateur = u.id)
    limit 1
  );
end;
$$;

comment on function public.compte_jamais_utilise is
  'Compte sans accès, jamais confirmé ni utilisé, pour cet email (direction) : il peut être refait sans rien perdre.';

-- ---------------------------------------------------------------------
-- 3. Inviter un membre
-- Le compte de connexion vient d'être créé par le serveur du site (il n'a
-- encore servi à personne) : cette fonction le retrouve par son email,
-- puis fait tout le reste. Si une étape échoue, rien n'est enregistré.
--
-- Une personne déjà connue est reprise telle quelle : on remplit seulement
-- ce qui est vide, on n'écrase rien.
-- ---------------------------------------------------------------------
create or replace function public.inviter_membre(
  p_email         text,
  p_prenom        text,
  p_nom           text,
  p_tel           text,
  p_etablissement text,
  p_filiere       text,
  p_annee         text,
  p_departement   uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email         text := lower(btrim(coalesce(p_email, '')));
  v_tel           text := nullif(btrim(coalesce(p_tel, '')), '');
  v_etablissement text := public.texte_propre(p_etablissement);
  v_filiere       text := public.texte_propre(p_filiere);
  v_annee         text := public.texte_propre(p_annee);
  v_utilisateur   uuid;
  v_saison        uuid;
  v_personne      uuid;
begin
  if public.mon_niveau() < 3 then
    raise exception 'Seuls le Président et le Chief Supervisor invitent un membre.' using errcode = '42501';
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
  if not exists (
    select 1 from public.departement d
    where d.id_departement = p_departement and d.actif
  ) then
    raise exception 'CHAMP_INVALIDE:departement' using errcode = '22023';
  end if;

  select s.id_saison into v_saison from public.saison s where s.statut = 'ACTIVE';
  if v_saison is null then
    raise exception 'AUCUNE_SAISON_ACTIVE' using errcode = 'P0001';
  end if;

  -- Le compte à relier : tout juste créé, sans accès, jamais utilisé.
  if public.etat_compte(v_email) <> 'COMPTE_SANS_ACCES' then
    raise exception 'COMPTE_INDISPONIBLE' using errcode = 'P0001';
  end if;
  select u.id into v_utilisateur
  from auth.users u
  where lower(u.email) = v_email and u.last_sign_in_at is null;
  if v_utilisateur is null then
    raise exception 'COMPTE_INDISPONIBLE' using errcode = 'P0001';
  end if;

  -- Personne : créée si l'email est inconnu (nom, prénom, email et
  -- téléphone sont vérifiés par cette fonction).
  v_personne := public.trouver_ou_creer_personne(p_nom, p_prenom, v_email, v_tel);
  update public.personne p
  set tel           = coalesce(nullif(btrim(p.tel), ''), v_tel),
      etablissement = coalesce(nullif(btrim(p.etablissement), ''), v_etablissement),
      filiere       = coalesce(nullif(btrim(p.filiere), ''), v_filiere),
      annee         = coalesce(nullif(btrim(p.annee), ''), v_annee),
      updated_at    = now()
  where p.id_personne = v_personne;

  -- Adhésion : une seule par personne et par saison. Une adhésion Orbite
  -- devient donc Noyau ; un membre du Noyau qui a déjà un département le garde.
  insert into public.adhesion as a (id_personne, id_saison, type, id_departement)
  values (v_personne, v_saison, 'NOYAU', p_departement)
  on conflict (id_personne, id_saison) do update
    set id_departement = case when a.type = 'NOYAU' then coalesce(a.id_departement, excluded.id_departement)
                              else excluded.id_departement end,
        date_debut     = case when a.type = 'NOYAU' and a.statut = 'ACTIVE' then a.date_debut else current_date end,
        date_fin       = null,
        type           = 'NOYAU',
        statut         = 'ACTIVE',
        reconduite     = false;

  insert into public.acces_admin (id_utilisateur, id_personne) values (v_utilisateur, v_personne);
  insert into public.invitation (id_utilisateur, invite_par) values (v_utilisateur, public.ma_personne());

  return v_personne;
end;
$$;

comment on function public.inviter_membre is
  'Invitation d''un membre : personne, adhésion NOYAU de la saison active et accès, en une opération (direction).';

-- ---------------------------------------------------------------------
-- 4. Invitations en attente
-- L'email est celui du compte : c'est à lui que part l'invitation.
-- ---------------------------------------------------------------------
create or replace function public.invitations_en_attente()
returns table (
  id_personne uuid,
  prenom      text,
  nom         text,
  email       text,
  departement text,
  envoyee_le  timestamptz,
  lien_ouvert boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id_personne, p.prenom, p.nom, u.email::text,
         (select d.nom
          from public.adhesion ad
          join public.departement d on d.id_departement = ad.id_departement
          where ad.id_personne = p.id_personne and ad.type = 'NOYAU' and ad.statut = 'ACTIVE'
          order by ad.date_debut desc
          limit 1),
         greatest(i.invite_le, u.invited_at, u.recovery_sent_at),
         u.last_sign_in_at is not null
  from public.invitation i
  join public.acces_admin a on a.id_utilisateur = i.id_utilisateur
  join auth.users u on u.id = a.id_utilisateur
  join public.personne p on p.id_personne = a.id_personne
  where public.mon_niveau() >= 3
  order by 6 desc;
$$;

comment on function public.invitations_en_attente is
  'Membres invités qui ne sont pas encore entrés dans l''espace équipe (direction).';

-- Appelée par le site quand l'invité vient de choisir son mot de passe. Elle
-- ne concerne que le compte connecté : sans invitation, elle ne fait rien.
create or replace function public.accepter_invitation()
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from public.invitation i where i.id_utilisateur = auth.uid();
$$;

comment on function public.accepter_invitation is
  'L''invité connecté a choisi son mot de passe : son invitation n''est plus en attente.';

-- ---------------------------------------------------------------------
-- 5. Retirer et rendre un accès
-- Renvoient l'identifiant du compte, pour que le serveur du site le bloque
-- ou le débloque aussi dans Supabase Auth.
-- ---------------------------------------------------------------------
create or replace function public.retirer_acces(p_personne uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_acces    public.acces_admin;
  v_fonction text;
begin
  if public.mon_niveau() < 3 then
    raise exception 'Seuls le Président et le Chief Supervisor retirent un accès.' using errcode = '42501';
  end if;
  if p_personne = public.ma_personne() then
    raise exception 'Personne ne peut retirer son propre accès.' using errcode = '42501';
  end if;

  select a.* into v_acces from public.acces_admin a where a.id_personne = p_personne;
  if not found then
    raise exception 'Cette personne n''a pas d''accès à retirer.' using errcode = '22023';
  end if;
  if v_acces.proprietaire then
    raise exception 'L''accès du compte propriétaire ne se retire pas.' using errcode = '42501';
  end if;

  -- Une fonction ne reste pas à quelqu'un qui ne peut plus entrer. Comme
  -- seul le compte propriétaire retire la direction, il protège aussi son accès.
  select f.libelle || coalesce(' ' || d.nom, '') into v_fonction
  from public.occupation o
  join public.fonction f on f.code = o.code_fonction
  left join public.departement d on d.id_departement = o.id_departement
  where o.id_personne = p_personne and o.fin is null
  order by f.niveau desc
  limit 1;
  if v_fonction is not null then
    raise exception 'Cette personne est encore %. Retirez d''abord cette fonction, ou nommez un successeur.', v_fonction
      using errcode = '22023';
  end if;

  delete from public.acces_admin a where a.id_utilisateur = v_acces.id_utilisateur;
  insert into public.acces_retire (id_utilisateur, id_personne, note, retire_par)
  values (v_acces.id_utilisateur, p_personne, v_acces.note, public.ma_personne());

  return v_acces.id_utilisateur;
end;
$$;

comment on function public.retirer_acces is
  'Retire l''accès d''un membre à l''espace équipe ; sa fiche et ce qu''il a créé restent (direction, jamais soi-même).';

create or replace function public.rendre_acces(p_personne uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_retrait public.acces_retire;
begin
  if public.mon_niveau() < 3 then
    raise exception 'Seuls le Président et le Chief Supervisor rendent un accès.' using errcode = '42501';
  end if;
  if not public.est_du_noyau(p_personne) then
    raise exception 'Cette personne n''est plus membre du Noyau.' using errcode = '22023';
  end if;

  delete from public.acces_retire r where r.id_personne = p_personne returning r.* into v_retrait;
  if v_retrait.id_utilisateur is null then
    raise exception 'L''accès de cette personne n''a pas été retiré.' using errcode = '22023';
  end if;
  insert into public.acces_admin (id_utilisateur, id_personne, note)
  values (v_retrait.id_utilisateur, p_personne, v_retrait.note);

  return v_retrait.id_utilisateur;
end;
$$;

comment on function public.rendre_acces is
  'Rend son accès à un membre à qui il avait été retiré (direction).';

-- ---------------------------------------------------------------------
-- Droits d'exécution : comptes connectés uniquement, chaque fonction
-- vérifiant ensuite le niveau.
-- ---------------------------------------------------------------------
revoke all on function
  public.acces_personne(uuid), public.etat_compte(text), public.compte_jamais_utilise(text),
  public.inviter_membre(text, text, text, text, text, text, text, uuid),
  public.invitations_en_attente(), public.accepter_invitation(),
  public.retirer_acces(uuid), public.rendre_acces(uuid)
  from public, anon;
grant execute on function
  public.acces_personne(uuid), public.etat_compte(text), public.compte_jamais_utilise(text),
  public.inviter_membre(text, text, text, text, text, text, text, uuid),
  public.invitations_en_attente(), public.accepter_invitation(),
  public.retirer_acces(uuid), public.rendre_acces(uuid)
  to authenticated;
