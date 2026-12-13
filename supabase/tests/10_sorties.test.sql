-- Sorties de l'équipe.
--
-- Règles : les visiteurs et les comptes sans accès ne voient rien ; toute
-- l'équipe lit et propose des idées ; chacun ne modifie et ne supprime que
-- les siennes. L'équipe Membership (département « Membres », son Head of) et
-- la direction organisent : fiches, bilans, statuts, archivage. Seule la
-- direction supprime définitivement le reste.
begin;
\ir outils.psql
select no_plan();

-- Mia (membre) est dans le département Membres ; Malik (membre2) dans Tech ;
-- Hana (head_of) est Head of Events : elle n'organise pas les sorties.
update public.adhesion
set id_departement = (select id_departement from public.departement where nom = 'Membres')
where id_adhesion = '00000000-0000-0000-0012-000000000002';
update public.adhesion
set id_departement = (select id_departement from public.departement where nom = 'Tech')
where id_adhesion = '00000000-0000-0000-0012-000000000003';

-- S1 idée de Malik, S2 idée de Hana, S3 sortie prévue, S4 sortie faite,
-- S5 idée archivée de Malik, S6 sortie annulée, S7 idée de Mia.
insert into public.sortie (id_sortie, statut, titre, description, cout_estime, cree_par, archivee_le) values
  ('00000000-0000-0000-0020-000000000001', 'IDEE', 'Escape game', 'À cinq par salle', 800, '00000000-0000-0000-0002-000000000003', null),
  ('00000000-0000-0000-0020-000000000002', 'IDEE', 'Randonnée', null, null, '00000000-0000-0000-0002-000000000004', null),
  ('00000000-0000-0000-0020-000000000005', 'IDEE', 'Karting', null, 3000, '00000000-0000-0000-0002-000000000003', now()),
  ('00000000-0000-0000-0020-000000000007', 'IDEE', 'Bowling', null, null, '00000000-0000-0000-0002-000000000002', null);
insert into public.sortie (id_sortie, statut, titre, cree_par, date_sortie, lieu) values
  ('00000000-0000-0000-0020-000000000003', 'PREVUE', 'Plage', '00000000-0000-0000-0002-000000000002', current_date + 7, 'Tichy'),
  ('00000000-0000-0000-0020-000000000006', 'PREVUE', 'Cinéma', '00000000-0000-0000-0002-000000000002', current_date - 20, 'Béjaïa');
update public.sortie set statut = 'ANNULEE' where id_sortie = '00000000-0000-0000-0020-000000000006';
insert into public.sortie (id_sortie, statut, titre, cree_par) values
  ('00000000-0000-0000-0020-000000000004', 'PREVUE', 'Café jeux', '00000000-0000-0000-0002-000000000002');
update public.sortie set
  statut = 'FAITE', date_sortie = current_date - 10, heure_rdv = '17:00', heure_fin = '20:00',
  lieu = 'Aâmriw', reservation = true, cout_personne = 500, compris = 'Une boisson',
  trajet_aller = 'Bus', trajet_retour = 'À pied', plan_b = 'Le salon de thé',
  id_referent = '00000000-0000-0000-0002-000000000003',
  presents = 14, cout_reel = 600, a_marche = 'Les jeux', a_coince = 'Le bruit',
  a_refaire = 'OUI_MAIS', a_refaire_precision = 'plus tôt', lien_photos = 'https://photos.exemple/x'
where id_sortie = '00000000-0000-0000-0020-000000000004';

-- ---------- Qui organise ----------
select is(tests.valeur('sans_acces', 'select public.gere_sorties()'), 'false', 'gere_sorties : compte sans accès');
select is(tests.valeur('membre', 'select public.gere_sorties()'), 'true', 'gere_sorties : membre du département Membres');
select is(tests.valeur('membre2', 'select public.gere_sorties()'), 'false', 'gere_sorties : membre d''un autre département');
select is(tests.valeur('head_of', 'select public.gere_sorties()'), 'false', 'gere_sorties : Head of d''un autre département');
select is(tests.valeur('direction', 'select public.gere_sorties()'), 'true', 'gere_sorties : direction');
select is(tests.valeur('proprietaire', 'select public.gere_sorties()'), 'true', 'gere_sorties : compte propriétaire');
select is(tests.valeur('visiteur', 'select public.gere_sorties()'), 'refus:42501', 'gere_sorties : fermée aux visiteurs');

-- Le Head of Membres organise, même sans département sur son adhésion.
update public.occupation
set id_departement = (select id_departement from public.departement where nom = 'Membres')
where id_occupation = '00000000-0000-0000-0011-000000000001';
select is(tests.valeur('head_of', 'select public.gere_sorties()'), 'true', 'gere_sorties : Head of Membres');
update public.occupation
set id_departement = (select id_departement from public.departement where nom = 'Events')
where id_occupation = '00000000-0000-0000-0011-000000000001';

-- Une adhésion terminée ne donne plus rien.
update public.adhesion set statut = 'CLOTUREE' where id_adhesion = '00000000-0000-0000-0012-000000000002';
select is(tests.valeur('membre', 'select public.gere_sorties()'), 'false', 'gere_sorties : adhésion clôturée');
update public.adhesion set statut = 'ACTIVE' where id_adhesion = '00000000-0000-0000-0012-000000000002';

-- ---------- Lecture ----------
select tests.matrice($$select id_sortie from public.sortie$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:7 membre2=ok:7 head_of=ok:7 direction=ok:7 proprietaire=ok:7',
  'sortie : lecture par l''équipe seulement');

-- ---------- Proposer une idée ----------
select tests.matrice($$insert into public.sortie (titre, description, cout_estime) values ('Pique-nique', 'Au lac', 300)$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=ok:1 membre2=ok:1 head_of=ok:1 direction=ok:1 proprietaire=ok:1',
  'sortie : toute l''équipe propose une idée');
select tests.matrice($$insert into public.sortie (titre, cree_par) values ('Usurpée', '00000000-0000-0000-0002-000000000002')$$,
  'membre2=refus:42501 direction=refus:42501',
  'sortie : l''auteur ne se choisit pas');
select is(
  tests.valeur('membre2', $$insert into public.sortie (titre) values ('À moi') returning cree_par$$),
  '00000000-0000-0000-0002-000000000003',
  'sortie : l''auteur est la personne connectée');
select tests.matrice($$insert into public.sortie (titre) values ('   ')$$, 'membre=refus:23514', 'sortie : titre vide refusé');
select tests.matrice($$insert into public.sortie (titre, cout_estime) values ('Négatif', -5)$$, 'membre=refus:23514', 'sortie : coût négatif refusé');
select tests.matrice($$insert into public.sortie (titre, lieu) values ('Idée avec lieu', 'Tichy')$$,
  'membre=refus:23514 direction=refus:23514', 'sortie : une idée n''a pas de fiche');

-- ---------- Créer une fiche ----------
select tests.matrice($$insert into public.sortie (statut, titre, date_sortie) values ('PREVUE', 'Barbecue', current_date + 3)$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=ok:1 membre2=refus:42501 head_of=refus:42501 direction=ok:1 proprietaire=ok:1',
  'sortie : fiche créée par l''équipe Membership et la direction');
select tests.matrice($$insert into public.sortie (statut, titre, date_sortie) values ('FAITE', 'Directe', current_date - 3)$$,
  'membre=refus:P0001', 'sortie : pas de création directement faite');
select tests.matrice($$insert into public.sortie (statut, titre, presents) values ('PREVUE', 'Bilan', 3)$$,
  'membre=refus:42501', 'sortie : pas de bilan à la création');
select tests.matrice($$insert into public.sortie (statut, titre, id_referent) values ('PREVUE', 'Référent', '00000000-0000-0000-0002-000000000010')$$,
  'membre=refus:P0001', 'sortie : référent hors du Noyau refusé');
select tests.matrice($$insert into public.sortie (statut, titre, id_referent) values ('PREVUE', 'Référent', '00000000-0000-0000-0002-000000000003')$$,
  'membre=ok:1', 'sortie : référent du Noyau accepté');

-- ---------- Modifier une idée ----------
select tests.matrice($$update public.sortie set titre = 'Escape game géant' where id_sortie = '00000000-0000-0000-0020-000000000001'$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=refus:42501 membre2=ok:1 head_of=ok:0 direction=refus:42501 proprietaire=refus:42501',
  'idée de Malik : lui seul change son texte');
select tests.matrice($$update public.sortie set titre = 'Randonnée à Gouraya' where id_sortie = '00000000-0000-0000-0020-000000000002'$$,
  'membre2=ok:0 head_of=ok:1', 'idée de Hana : elle seule change son texte');
select tests.matrice($$update public.sortie set titre = 'Karting bis' where id_sortie = '00000000-0000-0000-0020-000000000005'$$,
  'membre2=ok:0', 'idée archivée : son auteur ne la modifie plus');
select tests.matrice($$update public.sortie set cree_par = '00000000-0000-0000-0002-000000000002'$$,
  'membre2=refus:42501 direction=refus:42501', 'sortie : l''auteur ne change pas');

-- ---------- Archiver une idée ----------
select tests.matrice($$update public.sortie set archivee_le = now() where id_sortie = '00000000-0000-0000-0020-000000000001'$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:1 membre2=refus:42501 head_of=ok:0 direction=ok:1',
  'idée : archivée par les organisateurs');
select tests.matrice($$update public.sortie set archivee_le = null where id_sortie = '00000000-0000-0000-0020-000000000005'$$,
  'membre=ok:1 membre2=ok:0 direction=ok:1', 'idée archivée : ressortie par les organisateurs');
select tests.matrice($$update public.sortie set archivee_le = now() where id_sortie = '00000000-0000-0000-0020-000000000003'$$,
  'membre=refus:23514', 'fiche : ne s''archive pas');

-- ---------- Planifier une idée ----------
select tests.matrice($$update public.sortie set statut = 'PREVUE', date_sortie = current_date + 5, lieu = 'Centre-ville', cout_personne = 800
  where id_sortie = '00000000-0000-0000-0020-000000000001'$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:1 membre2=refus:42501 head_of=ok:0 direction=ok:1',
  'idée : planifiée par les organisateurs, pas par son auteur');
select tests.matrice($$update public.sortie set statut = 'PREVUE' where id_sortie = '00000000-0000-0000-0020-000000000005'$$,
  'membre=refus:P0001', 'idée archivée : se ressort avant d''être planifiée');
select tests.matrice($$update public.sortie set statut = 'FAITE', date_sortie = current_date where id_sortie = '00000000-0000-0000-0020-000000000001'$$,
  'membre=refus:P0001', 'idée : ne passe pas directement à « faite »');

-- ---------- Modifier une fiche, remplir le bilan ----------
select tests.matrice($$update public.sortie set lieu = 'Boulimat', plan_b = 'Reporter' where id_sortie = '00000000-0000-0000-0020-000000000003'$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:1 membre2=ok:0 head_of=ok:0 direction=ok:1 proprietaire=ok:1',
  'fiche : modifiée par les organisateurs');
select tests.matrice($$update public.sortie set statut = 'FAITE' where id_sortie = '00000000-0000-0000-0020-000000000003'$$,
  'membre=refus:P0001 direction=refus:P0001', 'fiche : pas « faite » avant la date');
select tests.matrice($$update public.sortie set statut = 'FAITE', date_sortie = current_date - 1, presents = 9, cout_reel = 450, a_refaire = 'OUI'
  where id_sortie = '00000000-0000-0000-0020-000000000003'$$,
  'membre=ok:1 membre2=ok:0 head_of=ok:0 direction=ok:1', 'fiche : bilan rempli par les organisateurs');
select tests.matrice($$update public.sortie set statut = 'FAITE', date_sortie = null where id_sortie = '00000000-0000-0000-0020-000000000003'$$,
  'membre=refus:23514', 'fiche : « faite » demande une date');
select tests.matrice($$update public.sortie set statut = 'ANNULEE' where id_sortie = '00000000-0000-0000-0020-000000000003'$$,
  'membre=ok:1 membre2=ok:0 direction=ok:1', 'fiche : annulée par les organisateurs');
select tests.matrice($$update public.sortie set statut = 'PREVUE' where id_sortie = '00000000-0000-0000-0020-000000000006'$$,
  'membre=ok:1 membre2=ok:0', 'fiche annulée : remise à « prévue »');
select tests.matrice($$update public.sortie set statut = 'IDEE', date_sortie = null, lieu = null where id_sortie = '00000000-0000-0000-0020-000000000003'$$,
  'membre=refus:P0001 direction=refus:P0001', 'fiche : ne redevient pas une idée');
select tests.matrice($$update public.sortie set a_refaire = 'OUI', a_refaire_precision = 'plus tôt' where id_sortie = '00000000-0000-0000-0020-000000000004'$$,
  'membre=refus:23514', 'bilan : précision réservée à « oui, mais… »');
select tests.matrice($$update public.sortie set lien_photos = 'javascript:alert(1)' where id_sortie = '00000000-0000-0000-0020-000000000004'$$,
  'membre=refus:23514', 'bilan : lien javascript: refusé');
select tests.matrice($$update public.sortie set lien_photos = 'http://exemple.org' where id_sortie = '00000000-0000-0000-0020-000000000004'$$,
  'membre=refus:23514', 'bilan : lien non chiffré refusé');

-- ---------- Supprimer ----------
select tests.matrice($$delete from public.sortie where id_sortie = '00000000-0000-0000-0020-000000000001'$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:0 membre2=ok:1 head_of=ok:0 direction=ok:1 proprietaire=ok:1',
  'idée de Malik : supprimée par lui ou par la direction, pas par l''équipe Membership');
select tests.matrice($$delete from public.sortie where id_sortie = '00000000-0000-0000-0020-000000000004'$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:0 membre2=ok:0 head_of=ok:0 direction=ok:1 proprietaire=ok:1',
  'fiche : suppression définitive réservée à la direction, même pour son auteur');

-- ---------- Refaire ----------
select tests.matrice($$select public.refaire_sortie('00000000-0000-0000-0020-000000000004')$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=ok:1 membre2=refus:42501 head_of=refus:42501 direction=ok:1',
  'refaire_sortie : les organisateurs');
select tests.matrice($$select public.refaire_sortie('00000000-0000-0000-0020-000000000006')$$,
  'membre=ok:1', 'refaire_sortie : une sortie annulée aussi');
select tests.matrice($$select public.refaire_sortie('00000000-0000-0000-0020-000000000003')$$,
  'membre=refus:P0001', 'refaire_sortie : pas une sortie à venir');
select tests.matrice($$select public.refaire_sortie('00000000-0000-0000-0020-000000000001')$$,
  'membre=refus:P0001', 'refaire_sortie : pas une idée');

select is(tests.executer('direction', $$select public.refaire_sortie('00000000-0000-0000-0020-000000000004')$$), 'ok:1', 'refaire_sortie : fiche créée');
select is(
  (select concat_ws('|', statut, titre, coalesce(date_sortie::text, 'sans date'), heure_rdv, heure_fin, lieu, reservation,
                    cout_personne, compris, trajet_aller, trajet_retour, plan_b, id_referent, cree_par)
   from public.sortie where refaite_de = '00000000-0000-0000-0020-000000000004'),
  'PREVUE|Café jeux|sans date|17:00:00|20:00:00|Aâmriw|t|600|Une boisson|Bus|À pied|Le salon de thé|'
  '00000000-0000-0000-0002-000000000003|00000000-0000-0000-0002-000000000005',
  'refaire_sortie : la partie « Avant » est reprise, au coût réel, la date reste à fixer');
select is(
  (select num_nonnulls(presents, cout_reel, a_marche, a_coince, a_refaire, a_refaire_precision, lien_photos)
   from public.sortie where refaite_de = '00000000-0000-0000-0020-000000000004'),
  0, 'refaire_sortie : le bilan est vide');

-- ---------- Noms ----------
select tests.matrice($$select * from public.noms_sorties()$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:4 membre2=ok:4', 'noms_sorties : réservée à l''équipe');

-- Malik quitte le Noyau : son nom reste lisible sur les sorties, et il
-- n'est pas repris comme référent d'une nouvelle fiche.
update public.adhesion set statut = 'CLOTUREE' where id_adhesion = '00000000-0000-0000-0012-000000000003';
select is(
  tests.valeur('membre', $$select prenom from public.noms_sorties() where id_personne = '00000000-0000-0000-0002-000000000003'$$),
  'Malik', 'noms_sorties : un membre parti garde son nom');
select is(tests.essayer('membre2', $$select id_sortie from public.sortie$$), 'ok:0', 'sortie : un membre parti ne lit plus rien');
select is(tests.executer('membre', $$select public.refaire_sortie('00000000-0000-0000-0020-000000000004')$$), 'ok:1', 'refaire_sortie : avec un référent parti');
select is(
  (select count(*)::int from public.sortie
   where refaite_de = '00000000-0000-0000-0020-000000000004'
     and cree_par = '00000000-0000-0000-0002-000000000002' and id_referent is null),
  1, 'refaire_sortie : le référent parti n''est pas repris');

select * from finish();
rollback;
