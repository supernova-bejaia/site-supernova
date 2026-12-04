-- Personnes, saisons, adhésions, centres d'intérêt, comptes autorisés,
-- et les fonctions qui lisent ou corrigent une fiche.
--
-- Règles (README, docs/modele-de-donnees.md) :
--   - un visiteur ne lit que les centres d'intérêt ;
--   - un membre lit sa fiche et celles du Noyau actuel (nom, études) ;
--     un Head of et la direction lisent toutes les fiches ;
--   - email et téléphone : direction seulement, par des fonctions ;
--   - personne n'écrit directement dans ces tables.
begin;
\ir outils.psql
select no_plan();

-- ---------- personne ----------
select tests.matrice($$select id_personne, nom, prenom, etablissement from public.personne$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:5 head_of=ok:7 direction=ok:7',
  'personne : lecture (membre : lui-même et le Noyau actuel)');
select tests.matrice($$select 1 from public.personne where id_personne = '00000000-0000-0000-0002-000000000011'$$,
  'membre=ok:0 head_of=ok:1',
  'personne : un membre ne lit pas la fiche d''un ancien membre');
select tests.matrice($$select email from public.personne$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'personne : email illisible directement, même par la direction');
select tests.matrice($$select tel from public.personne$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'personne : téléphone illisible directement');
select tests.matrice($$insert into public.personne (nom, prenom, email) values ('X', 'Y', 'x@y.dz')$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'personne : aucun ajout direct');
select tests.matrice($$update public.personne set nom = 'Pirate'$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'personne : aucune modification directe');
select tests.matrice($$delete from public.personne$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'personne : aucune suppression directe');

-- ---------- saison ----------
select tests.matrice($$select * from public.saison$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:1 head_of=ok:1 direction=ok:1',
  'saison : lecture');
select tests.matrice($$insert into public.saison (nom, date_debut, statut) values ('S2', current_date, 'A_VENIR')$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'saison : aucun ajout');
select tests.matrice($$update public.saison set nom = 'X'$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'saison : aucune modification');
select tests.matrice($$delete from public.saison$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'saison : aucune suppression');

-- ---------- adhesion ----------
select tests.matrice($$select * from public.adhesion$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:1 head_of=ok:7 direction=ok:7',
  'adhesion : lecture (membre : les siennes)');
select tests.matrice($$insert into public.adhesion (id_personne, id_saison, type)
    select '00000000-0000-0000-0002-000000000011', id_saison, 'NOYAU' from public.saison$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'adhesion : personne ne se donne une adhésion Noyau');
select tests.matrice($$update public.adhesion set type = 'NOYAU'$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'adhesion : aucune modification directe');
select tests.matrice($$delete from public.adhesion$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'adhesion : aucune suppression');

-- ---------- centre_interet ----------
select tests.matrice($$select * from public.centre_interet$$,
  'visiteur=ok:9 sans_acces=ok:9 membre=ok:9 head_of=ok:9 direction=ok:9',
  'centre_interet : lecture publique');
select tests.matrice($$insert into public.centre_interet (nom) values ('Piège')$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'centre_interet : aucun ajout');
select tests.matrice($$update public.centre_interet set nom = nom || '!'$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'centre_interet : aucune modification');
select tests.matrice($$delete from public.centre_interet$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'centre_interet : aucune suppression');

-- ---------- interet_adhesion ----------
select tests.matrice($$select * from public.interet_adhesion$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:0 head_of=ok:2 direction=ok:2',
  'interet_adhesion : lecture à partir de Head of');
select tests.matrice($$delete from public.interet_adhesion$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'interet_adhesion : aucune suppression');
select tests.matrice($$insert into public.interet_adhesion select '00000000-0000-0000-0012-000000000002', id_centre_interet from public.centre_interet limit 1$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'interet_adhesion : aucun ajout');

-- ---------- acces_admin : fermée à tous ----------
select tests.matrice($$select * from public.acces_admin$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501 proprietaire=refus:42501',
  'acces_admin : illisible');
select tests.matrice($$insert into public.acces_admin (id_utilisateur) values ('00000000-0000-0000-0001-000000000001')$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'acces_admin : un compte ne s''ajoute pas lui-même');
select tests.matrice($$update public.acces_admin set proprietaire = true$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'acces_admin : personne ne devient propriétaire');
select tests.matrice($$delete from public.acces_admin$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'acces_admin : aucune suppression');

-- ---------- Coordonnées des inscrits : direction seulement ----------
select tests.matrice($$select * from public.coordonnees_personne('00000000-0000-0000-0002-000000000010')$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=ok:1',
  'coordonnees_personne()');
select tests.matrice($$select * from public.fiche_a_modifier('00000000-0000-0000-0002-000000000010')$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=ok:1',
  'fiche_a_modifier()');
select tests.matrice($$select public.modifier_fiche_personne('00000000-0000-0000-0002-000000000010',
    'Omar', 'Orbite', 'omar2@test.local', null, null, null, null)$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=ok:1',
  'modifier_fiche_personne()');
select tests.matrice($$select public.modifier_coordonnees('00000000-0000-0000-0002-000000000010', 'omar3@test.local', null)$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=ok:1',
  'modifier_coordonnees()');
select is(tests.essayer('direction', $$select public.modifier_fiche_personne('00000000-0000-0000-0002-000000000010',
    'Omar', 'Orbite', 'mia@test.local', null, null, null, null)$$), 'refus:22023',
  'modifier_fiche_personne() : un email déjà pris est refusé');

-- ---------- Mon compte ----------
select tests.matrice($$select * from public.mon_profil() where mon_profil is not null$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:1 head_of=ok:1 direction=ok:1',
  'mon_profil() : sa propre fiche seulement');
select is(tests.valeur('membre', $$select public.mon_profil() ->> 'email'$$), 'mia@test.local',
  'mon_profil() : la fiche du compte connecté');
select tests.matrice($$select public.modifier_mon_profil('Nouveau', 'Nom', null, null, null)$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=ok:1 head_of=ok:1 direction=ok:1',
  'modifier_mon_profil()');
select is(tests.executer('membre', $$select public.modifier_mon_profil('Mia', 'Changé', 'Univ', 'Info', 'M1')$$), 'ok:1',
  'modifier_mon_profil() : enregistré');
select is((select nom || '/' || email || '/' || tel from public.personne where id_personne = '00000000-0000-0000-0002-000000000002'),
  'Changé/mia@test.local/0550000002',
  'modifier_mon_profil() : seule la fiche du compte, sans toucher email ni téléphone');
select is((select count(*)::int from public.personne where nom = 'Changé'), 1,
  'modifier_mon_profil() : aucune autre fiche modifiée');

select * from finish();
rollback;
