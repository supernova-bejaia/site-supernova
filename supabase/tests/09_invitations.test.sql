-- Invitations et accès à l'espace équipe (migration inviter_membres).
--
-- Règles : la direction seule invite, voit les invitations en attente,
-- retire et rend un accès. Une invitation ne crée pas de doublon et
-- n'écrase rien. On ne retire ni son propre accès, ni celui du compte
-- propriétaire ; la fiche et les créations restent.
begin;
\ir outils.psql
select no_plan();

-- Comptes tout juste créés par le site (pas encore utilisés), et un compte
-- déjà utilisé sans accès.
insert into auth.users (id, email, email_confirmed_at, last_sign_in_at) values
  ('00000000-0000-0000-0001-000000000020', 'nina@test.local', null, null),
  ('00000000-0000-0000-0001-000000000021', 'omar@test.local', null, null),
  ('00000000-0000-0000-0001-000000000022', 'alex@test.local', null, null),
  ('00000000-0000-0000-0001-000000000023', 'utilise@test.local', now(), now()),
  ('00000000-0000-0000-0001-000000000024', 'mia@test.local', null, null);
insert into tests.compte values
  ('nina', '00000000-0000-0000-0001-000000000020', 'authenticated');

create function tests.inviter(p_email text, p_prenom text default 'Nina', p_annee text default 'L2',
                              p_departement text default 'Membres', p_tel text default '0550000020')
returns text language sql as $$
  select format('select public.inviter_membre(%L, %L, ''Nova'', %L, ''Université de Béjaïa'', ''Biologie'', %L, %L)',
    p_email, p_prenom, p_tel, p_annee,
    (select id_departement from public.departement where nom = p_departement))
$$;

-- ---------- Tables fermées ----------
select tests.matrice($$select * from public.invitation$$,
  'visiteur=refus:42501 membre=refus:42501 direction=refus:42501 proprietaire=refus:42501',
  'invitation : aucune lecture directe');
select tests.matrice($$select * from public.acces_retire$$,
  'visiteur=refus:42501 membre=refus:42501 direction=refus:42501 proprietaire=refus:42501',
  'acces_retire : aucune lecture directe');
select tests.matrice($$insert into public.acces_retire (id_utilisateur, id_personne) values
  ('00000000-0000-0000-0001-000000000003', '00000000-0000-0000-0002-000000000003')$$,
  'membre=refus:42501 direction=refus:42501', 'acces_retire : aucune écriture directe');

-- ---------- Qui peut inviter ----------
select tests.matrice(tests.inviter('nina@test.local'),
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=ok:1 proprietaire=ok:1',
  'inviter_membre() : direction et plus');
select tests.matrice($$select public.etat_compte('nina@test.local')$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=ok:1',
  'etat_compte() : direction et plus');
select tests.matrice($$select public.compte_jamais_utilise('nina@test.local')$$,
  'visiteur=refus:42501 membre=refus:42501 head_of=refus:42501 direction=ok:1',
  'compte_jamais_utilise() : direction et plus');

-- ---------- Un email a-t-il déjà un compte ? ----------
select is(tests.valeur('direction', $$select public.etat_compte('personne@test.local')$$), 'LIBRE', 'Email inconnu : libre');
select is(tests.valeur('direction', $$select public.etat_compte('omar@test.local')$$), 'COMPTE_SANS_ACCES', 'Compte sans accès');
select is(tests.valeur('direction', $$select public.etat_compte('  MEMBRE@test.local ')$$), 'ACTIF', 'Email d''un compte (casse et espaces ignorés)');
select is(tests.valeur('direction', $$select public.etat_compte('mia@test.local')$$), 'ACTIF', 'Email de la fiche d''un membre qui se connecte avec une autre adresse');
select is(tests.valeur('direction', $$select public.etat_compte('paul@test.local')$$), 'PROPRIETAIRE', 'Compte propriétaire');
select is(tests.valeur('direction', $$select public.compte_jamais_utilise('utilise@test.local')$$), '<null>', 'Un compte déjà utilisé ne se refait pas');
select is(tests.valeur('direction', $$select public.compte_jamais_utilise('membre@test.local')$$), '<null>', 'Un compte avec accès ne se refait pas');

-- ---------- Ce qui est refusé, sans rien laisser derrière ----------
select tests.matrice(tests.inviter('inconnu@test.local'), 'direction=refus:P0001', 'Sans compte de connexion : refus');
select tests.matrice(tests.inviter('utilise@test.local'), 'direction=refus:P0001', 'Compte déjà utilisé : refus');
select tests.matrice(tests.inviter('membre@test.local'), 'direction=refus:P0001', 'Email qui a déjà un accès : refus');
select tests.matrice(tests.inviter('mia@test.local'), 'direction=refus:P0001', 'Personne qui a déjà un accès sous un autre email : refus');
select tests.matrice(tests.inviter('nina@test.local', ''), 'direction=refus:22023', 'Prénom obligatoire');
select tests.matrice(tests.inviter('nina@test.local', 'Nina', ''), 'direction=refus:22023', 'Année d''études obligatoire');
select tests.matrice(tests.inviter('nina@test.local', 'Nina', 'L2', 'Inexistant'), 'direction=refus:22023', 'Département obligatoire');
select tests.matrice(tests.inviter('nina@test.local', 'Nina', 'L2', 'Membres', 'abc'), 'direction=refus:22023', 'Téléphone mal écrit');
select is((select count(*) from public.personne where lower(email) = 'nina@test.local'), 0::bigint, 'Après les refus : aucune fiche créée');

-- ---------- Nouvelle personne ----------
select is(tests.executer('direction', tests.inviter('nina@test.local')), 'ok:1', 'Nina est invitée');
select is(
  (select p.prenom || ' ' || p.nom || ' ' || p.tel || ' ' || p.filiere || ' ' || p.annee || ' ' || a.type || ' ' || a.statut || ' ' || d.nom
   from public.personne p
   join public.adhesion a on a.id_personne = p.id_personne
   join public.saison s on s.id_saison = a.id_saison and s.statut = 'ACTIVE'
   join public.departement d on d.id_departement = a.id_departement
   join public.acces_admin x on x.id_personne = p.id_personne
   where lower(p.email) = 'nina@test.local' and x.id_utilisateur = '00000000-0000-0000-0001-000000000020'),
  'Nina Nova 0550000020 Biologie L2 NOYAU ACTIVE Membres',
  'Personne, adhésion NOYAU avec département et accès, en une opération');
select is(tests.valeur('nina', 'select public.mon_niveau()'), '1', 'Nina entre comme simple membre');
select is(tests.executer('direction', tests.inviter('nina@test.local')), 'refus:P0001', 'Seconde invitation : pas de doublon');

-- ---------- Personne déjà connue : rien n'est écrasé ----------
select is(tests.executer('direction', tests.inviter('omar@test.local', 'Autre', 'M2', 'Events', '0770000000')), 'ok:1', 'Omar (Orbite) est invité');
select is(
  (select p.prenom || ' ' || p.nom || ' ' || p.tel || ' ' || p.filiere || ' ' || p.annee || ' ' || a.type || ' ' || a.statut || ' ' || d.nom
   from public.personne p
   join public.adhesion a on a.id_personne = p.id_personne
   join public.departement d on d.id_departement = a.id_departement
   where p.id_personne = '00000000-0000-0000-0002-000000000010'),
  'Omar Orbite 0550000010 Chimie L1 NOYAU ACTIVE Events',
  'Omar garde sa fiche ; son adhésion Orbite devient Noyau');
select is((select count(*) from public.adhesion where id_personne = '00000000-0000-0000-0002-000000000010'), 1::bigint, 'Une seule adhésion pour la saison');
select is(tests.executer('direction', tests.inviter('alex@test.local')), 'ok:1', 'Alex (ancien membre) est invité');
select is(
  (select type || ' ' || statut from public.adhesion where id_personne = '00000000-0000-0000-0002-000000000011'),
  'NOYAU ACTIVE', 'L''adhésion clôturée d''Alex reprend');

-- ---------- Invitations en attente ----------
select tests.matrice('select * from public.invitations_en_attente()',
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:0 head_of=ok:0 direction=ok:3 proprietaire=ok:3',
  'invitations_en_attente() : direction et plus');
select is(tests.valeur('direction', $$select public.etat_compte('nina@test.local')$$), 'EN_ATTENTE', 'Nina : invitation en attente');
select is(tests.executer('membre', 'select public.accepter_invitation()'), 'ok:1', 'accepter_invitation() par un autre compte');
select is(tests.valeur('direction', $$select public.etat_compte('nina@test.local')$$), 'EN_ATTENTE', '… ne change rien pour Nina');
select is(tests.executer('nina', 'select public.accepter_invitation()'), 'ok:1', 'Nina choisit son mot de passe');
select is(tests.valeur('direction', $$select public.etat_compte('nina@test.local')$$), 'ACTIF', 'Nina n''est plus en attente');
select is(tests.essayer('direction', 'select * from public.invitations_en_attente()'), 'ok:2', 'Deux invitations restent en attente');

-- ---------- Retirer un accès ----------
select tests.matrice($$select public.retirer_acces('00000000-0000-0000-0002-000000000003')$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 membre2=refus:42501 head_of=refus:42501 direction=ok:1 proprietaire=ok:1',
  'retirer_acces() : direction et plus');
select tests.matrice($$select public.retirer_acces('00000000-0000-0000-0002-000000000005')$$,
  'direction=refus:42501', 'Personne ne retire son propre accès');
select tests.matrice($$select public.retirer_acces('00000000-0000-0000-0002-000000000006')$$,
  'direction=refus:42501 proprietaire=refus:42501', 'L''accès du compte propriétaire ne se retire pas');
select tests.matrice($$select public.retirer_acces('00000000-0000-0000-0002-000000000004')$$,
  'direction=refus:22023', 'Une fonction en cours se retire d''abord');
select tests.matrice($$select public.rendre_acces('00000000-0000-0000-0002-000000000003')$$,
  'membre=refus:42501 head_of=refus:42501 direction=refus:22023', 'rendre_acces() : rien à rendre');

select is(tests.executer('direction', $$select public.retirer_acces('00000000-0000-0000-0002-000000000003')$$), 'ok:1', 'Malik perd son accès');
select is(tests.valeur('membre2', 'select public.mon_niveau()'), '0', 'Malik : plus aucun droit, tout de suite');
select is(tests.essayer('membre2', 'select id_article from public.article where statut = ''BROUILLON'''), 'ok:0', 'Malik ne voit plus les brouillons');
select is(
  (select count(*) from public.personne where id_personne = '00000000-0000-0000-0002-000000000003')
  + (select count(*) from public.adhesion where id_personne = '00000000-0000-0000-0002-000000000003' and statut = 'ACTIVE')
  + (select count(*) from public.article where id_auteur = '00000000-0000-0000-0001-000000000003'),
  3::bigint, 'La fiche, l''adhésion et les articles de Malik restent');
select is(tests.valeur('direction', $$select public.acces_personne('00000000-0000-0000-0002-000000000003')$$), 'RETIRE', 'Sa fiche indique un accès retiré');
select is(tests.valeur('direction', $$select public.etat_compte('malik@test.local')$$), 'RETIRE', 'Son email aussi : on rend l''accès, on ne réinvite pas');
select is(tests.essayer('direction', $$select public.retirer_acces('00000000-0000-0000-0002-000000000003')$$), 'refus:22023', 'Un accès ne se retire pas deux fois');

-- ---------- Rendre un accès ----------
select is(tests.executer('direction', $$select public.rendre_acces('00000000-0000-0000-0002-000000000003')$$), 'ok:1', 'La direction rend l''accès');
select is(tests.valeur('membre2', 'select public.mon_niveau()'), '1', 'Malik retrouve ses droits de membre');
select is(tests.valeur('direction', $$select public.acces_personne('00000000-0000-0000-0002-000000000003')$$), 'ACTIF', 'Accès actif');

select * from finish();
rollback;
