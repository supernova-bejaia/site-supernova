-- =====================================================================
-- Supernova — Migration : sorties de l'équipe
--
-- Objectif : organiser la vie d'équipe (café, plage, escape game…) dans
-- l'espace équipe, et garder la mémoire de chaque sortie pour la
-- suivante. Les sorties ne sont PAS des événements : aucun lien avec la
-- table evenement, et rien n'est jamais visible du public.
--
--   1. sortie          : une idée, puis la fiche de la sortie (« Avant »
--                        et « Après », comme le modèle papier)
--   2. gere_sorties()  : qui organise (équipe Membership et direction)
--   3. déclencheur     : statuts permis, texte d'une idée protégé
--   4. règles d'accès  : lecture par l'équipe, écriture selon les droits
--   5. refaire_sortie(): nouvelle fiche à partir d'une ancienne
--   6. noms_sorties()  : noms des auteurs et des référents
--
-- L'équipe Membership, ce sont les membres dont l'adhésion Noyau en cours
-- est dans le département « Membres », et le Head of Membres. Le nom du
-- département ne change pas : s'il était renommé un jour, adapter
-- gere_sorties().
--
-- Ce que cette migration ne fait PAS : aucune table existante n'est
-- modifiée, aucune sortie n'est créée.
--
-- Annulation : supabase/annulations/20261212180000_sorties_annuler.sql
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. SORTIE : une ligne du début à la fin, de l'idée au bilan
-- ---------------------------------------------------------------------
create table public.sortie (
  id_sortie           uuid primary key default gen_random_uuid(),
  statut              text not null default 'IDEE'
                      check (statut in ('IDEE', 'PREVUE', 'FAITE', 'ANNULEE')),

  -- L'idée. Le titre devient l'« Activité » de la fiche.
  titre               text not null check (char_length(btrim(titre)) between 1 and 120),
  description         text check (char_length(description) <= 1000),
  cout_estime         integer check (cout_estime between 0 and 1000000),

  -- Avant la sortie.
  date_sortie         date,          -- vide = date à fixer
  heure_rdv           time,
  heure_fin           time,
  lieu                text check (char_length(lieu) <= 200),
  reservation         boolean,       -- vide = pas encore précisé
  cout_personne       integer check (cout_personne between 0 and 1000000),
  compris             text check (char_length(compris) <= 300),
  trajet_aller        text check (char_length(trajet_aller) <= 300),
  trajet_retour       text check (char_length(trajet_retour) <= 300),
  plan_b              text check (char_length(plan_b) <= 300),
  id_referent         uuid references public.personne (id_personne) on delete set null,

  -- Après la sortie (le bilan).
  presents            integer check (presents between 0 and 1000),
  cout_reel           integer check (cout_reel between 0 and 1000000),
  a_marche            text check (char_length(a_marche) <= 1000),
  a_coince            text check (char_length(a_coince) <= 1000),
  a_refaire           text check (a_refaire in ('OUI', 'NON', 'OUI_MAIS')),
  a_refaire_precision text check (char_length(a_refaire_precision) <= 200),
  -- https seulement : ni lien « javascript: », ni lien non chiffré.
  lien_photos         text check (char_length(lien_photos) <= 2000
                                  and lien_photos ~* '^https://[^[:space:]]+$'),

  cree_par            uuid default public.ma_personne()
                      references public.personne (id_personne) on delete set null,
  refaite_de          uuid references public.sortie (id_sortie) on delete set null,
  archivee_le         timestamptz,   -- une idée écartée, mais gardée
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),

  -- Une idée n'a ni organisation ni bilan ; seule une idée s'archive.
  constraint sortie_idee_sans_fiche check (
    statut <> 'IDEE'
    or num_nonnulls(date_sortie, heure_rdv, heure_fin, lieu, reservation, cout_personne,
                    compris, trajet_aller, trajet_retour, plan_b, id_referent,
                    presents, cout_reel, a_marche, a_coince, a_refaire,
                    a_refaire_precision, lien_photos) = 0
  ),
  constraint sortie_archive_idee check (archivee_le is null or statut = 'IDEE'),
  constraint sortie_faite_datee check (statut <> 'FAITE' or date_sortie is not null),
  constraint sortie_precision_refaire check (
    a_refaire_precision is null or a_refaire is not distinct from 'OUI_MAIS'
  )
);

comment on table public.sortie is
  'Sorties de l''équipe, de l''idée au bilan. Internes : jamais publiques, sans lien avec les événements.';
comment on column public.sortie.date_sortie is 'Vide tant que la date n''est pas fixée.';
comment on column public.sortie.archivee_le is 'Idée écartée par l''équipe Membership, gardée en mémoire.';

create index sortie_statut_date_idx on public.sortie (statut, date_sortie);
-- Suppression d'une personne ou d'une sortie : retrouver vite ses liens.
create index sortie_referent_idx on public.sortie (id_referent);
create index sortie_cree_par_idx on public.sortie (cree_par);
create index sortie_refaite_de_idx on public.sortie (refaite_de);

create trigger sortie_maj_updated_at
  before update on public.sortie
  for each row
  execute function public.maj_updated_at();

-- ---------------------------------------------------------------------
-- 2. Qui organise les sorties ?
-- ---------------------------------------------------------------------
create or replace function public.gere_sorties()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.mon_niveau() >= 3
    or (
      public.mon_niveau() >= 1
      and (
        exists (
          select 1
          from public.adhesion a
          join public.departement d on d.id_departement = a.id_departement
          where a.id_personne = public.ma_personne()
            and a.type = 'NOYAU'
            and a.statut = 'ACTIVE'
            and lower(d.nom) = 'membres'
        )
        or exists (
          select 1
          from public.occupation o
          join public.departement d on d.id_departement = o.id_departement
          where o.id_personne = public.ma_personne()
            and o.code_fonction = 'HEAD_OF'
            and o.fin is null
            and o.debut <= current_date
            and lower(d.nom) = 'membres'
        )
      )
    );
$$;

comment on function public.gere_sorties is
  'Le compte connecté organise-t-il les sorties ? Membres du département « Membres », leur Head of, et la direction.';

revoke all on function public.gere_sorties() from public, anon;
grant execute on function public.gere_sorties() to authenticated;

-- ---------------------------------------------------------------------
-- 3. Statuts permis et texte des idées
-- Les règles RLS disent qui modifie une ligne ; ce déclencheur dit ce
-- qu'on peut y changer.
-- ---------------------------------------------------------------------
create or replace function public.verifier_sortie()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.statut = 'IDEE' and old.statut <> 'IDEE' then
      raise exception 'Une sortie planifiée ne redevient pas une idée.' using errcode = 'P0001';
    end if;

    if old.statut = 'IDEE' and new.statut not in ('IDEE', 'PREVUE') then
      raise exception 'Une idée se planifie d''abord.' using errcode = 'P0001';
    end if;

    if old.statut = 'IDEE' and new.statut = 'PREVUE' and old.archivee_le is not null then
      raise exception 'Cette idée est archivée : ressortez-la d''abord.' using errcode = 'P0001';
    end if;

    -- Le texte d'une idée n'appartient qu'à son auteur. Sans compte
    -- connecté (intervention dans Supabase), rien n'est bloqué.
    if old.statut = 'IDEE' and new.statut = 'IDEE'
       and (new.titre, new.description, new.cout_estime)
           is distinct from (old.titre, old.description, old.cout_estime)
       and (select auth.uid()) is not null
       and old.cree_par is distinct from public.ma_personne() then
      raise exception 'Seul son auteur modifie une idée.' using errcode = '42501';
    end if;
  elsif new.statut not in ('IDEE', 'PREVUE') then
    raise exception 'Une sortie commence par une idée ou une fiche prévue.' using errcode = 'P0001';
  end if;

  if new.statut = 'FAITE'
     and new.date_sortie > (now() at time zone 'Africa/Algiers')::date then
    raise exception 'Cette sortie n''a pas encore eu lieu.' using errcode = 'P0001';
  end if;

  if new.id_referent is not null
     and (tg_op = 'INSERT' or new.id_referent is distinct from old.id_referent)
     and not public.est_du_noyau(new.id_referent) then
    raise exception 'Le référent doit être un membre du Noyau.' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

comment on function public.verifier_sortie is
  'Déclencheur : statuts permis d''une sortie, texte d''une idée réservé à son auteur, référent du Noyau.';

revoke all on function public.verifier_sortie() from public, anon, authenticated;

create trigger sortie_verifier
  before insert or update on public.sortie
  for each row
  execute function public.verifier_sortie();

-- ---------------------------------------------------------------------
-- 4. Règles d'accès
-- Visiteurs : aucun droit. L'équipe lit tout. Chacun propose des idées et
-- garde la main sur les siennes ; les organisateurs font le reste.
-- L'auteur (cree_par) et les dates de création ne se choisissent pas.
-- ---------------------------------------------------------------------
alter table public.sortie enable row level security;

revoke all on public.sortie from anon, authenticated;

grant select, delete on public.sortie to authenticated;
grant insert (
  statut, titre, description, cout_estime, date_sortie, heure_rdv, heure_fin, lieu,
  reservation, cout_personne, compris, trajet_aller, trajet_retour, plan_b, id_referent,
  refaite_de
) on public.sortie to authenticated;
grant update (
  statut, titre, description, cout_estime, date_sortie, heure_rdv, heure_fin, lieu,
  reservation, cout_personne, compris, trajet_aller, trajet_retour, plan_b, id_referent,
  presents, cout_reel, a_marche, a_coince, a_refaire, a_refaire_precision, lien_photos,
  archivee_le
) on public.sortie to authenticated;

create policy "Sorties : lecture par l'equipe"
  on public.sortie for select to authenticated
  using ((select public.mon_niveau()) >= 1);

create policy "Sorties : proposer une idee ou creer une fiche"
  on public.sortie for insert to authenticated
  with check (
    (select public.gere_sorties())
    or ((select public.mon_niveau()) >= 1
        and statut = 'IDEE'
        and cree_par = (select public.ma_personne()))
  );

create policy "Sorties : modifier ses idees, ou organiser"
  on public.sortie for update to authenticated
  using (
    (select public.gere_sorties())
    or ((select public.mon_niveau()) >= 1
        and statut = 'IDEE'
        and archivee_le is null
        and cree_par = (select public.ma_personne()))
  )
  with check (
    (select public.gere_sorties())
    or ((select public.mon_niveau()) >= 1
        and statut = 'IDEE'
        and archivee_le is null
        and cree_par = (select public.ma_personne()))
  );

create policy "Sorties : supprimer ses idees, ou tout pour la direction"
  on public.sortie for delete to authenticated
  using (
    (select public.mon_niveau()) >= 3
    or ((select public.mon_niveau()) >= 1
        and statut = 'IDEE'
        and cree_par = (select public.ma_personne()))
  );

-- ---------------------------------------------------------------------
-- 5. Refaire une sortie
-- Copie la partie « Avant », sans la date, avec un bilan vide. Tourne avec
-- les droits du compte connecté : les règles ci-dessus s'appliquent.
-- ---------------------------------------------------------------------
create or replace function public.refaire_sortie(p_sortie uuid)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_nouvelle uuid;
begin
  if not public.gere_sorties() then
    raise exception 'Seule l''équipe Membership et la direction organisent les sorties.'
      using errcode = '42501';
  end if;

  insert into public.sortie (
    statut, titre, description, heure_rdv, heure_fin, lieu, reservation, cout_personne,
    compris, trajet_aller, trajet_retour, plan_b, id_referent, refaite_de
  )
  select 'PREVUE', s.titre, s.description, s.heure_rdv, s.heure_fin, s.lieu, s.reservation,
         -- Le coût réel est une meilleure annonce que l'ancien prix prévu.
         coalesce(s.cout_reel, s.cout_personne),
         s.compris, s.trajet_aller, s.trajet_retour, s.plan_b,
         -- Un référent parti entre-temps n'est pas repris.
         case when public.est_du_noyau(s.id_referent) then s.id_referent end,
         s.id_sortie
  from public.sortie s
  where s.id_sortie = p_sortie
    and s.statut in ('FAITE', 'ANNULEE')
  returning id_sortie into v_nouvelle;

  if v_nouvelle is null then
    raise exception 'Seule une sortie faite ou annulée se refait.' using errcode = 'P0001';
  end if;

  return v_nouvelle;
end;
$$;

comment on function public.refaire_sortie is
  'Crée une fiche prévue à partir d''une sortie passée : partie « Avant » reprise, date à fixer, bilan vide.';

revoke all on function public.refaire_sortie(uuid) from public, anon;
grant execute on function public.refaire_sortie(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 6. Noms à afficher
-- Un simple membre ne lit pas la fiche d'une personne partie du Noyau :
-- cette fonction donne seulement le prénom et le nom des auteurs et des
-- référents.
-- ---------------------------------------------------------------------
create or replace function public.noms_sorties()
returns table (id_personne uuid, prenom text, nom text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id_personne, p.prenom, p.nom
  from public.personne p
  where public.mon_niveau() >= 1
    and (
      exists (select 1 from public.sortie s where s.cree_par = p.id_personne)
      or exists (select 1 from public.sortie s where s.id_referent = p.id_personne)
    );
$$;

comment on function public.noms_sorties is
  'Prénom et nom des auteurs et des référents des sorties, pour l''équipe.';

revoke all on function public.noms_sorties() from public, anon;
grant execute on function public.noms_sorties() to authenticated;
