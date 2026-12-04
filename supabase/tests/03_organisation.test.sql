-- Départements, fonctions, mandats (occupation) et niveaux de droits.
--
-- Règles : les membres lisent départements, fonctions et titulaires ; le
-- motif de fin d'un mandat n'est lu que par la direction et la personne
-- concernée ; les départements se gèrent par la direction ; les fonctions
-- dans Supabase seulement ; les mandats par nommer() et terminer_fonction() ;
-- Head of nommé par la direction, Président et Chief Supervisor par le
-- compte propriétaire ; personne ne modifie ses propres fonctions.
begin;
\ir outils.psql
select no_plan();

-- ---------- Niveaux ----------
select tests.matrice($$select 1 where public.mon_niveau() = 0$$, 'sans_acces=ok:1', 'mon_niveau() : 0 sans accès');
select tests.matrice($$select 1 where public.mon_niveau() = 1$$, 'membre=ok:1 membre2=ok:1', 'mon_niveau() : 1 membre');
select tests.matrice($$select 1 where public.mon_niveau() = 2$$, 'head_of=ok:1', 'mon_niveau() : 2 Head of');
select tests.matrice($$select 1 where public.mon_niveau() = 3$$, 'direction=ok:1', 'mon_niveau() : 3 direction');
select tests.matrice($$select 1 where public.mon_niveau() = 4$$, 'proprietaire=ok:1', 'mon_niveau() : 4 propriétaire');
select tests.matrice($$select public.mon_niveau()$$, 'visiteur=refus:42501', 'mon_niveau() : fermée aux visiteurs');
select tests.matrice($$select 1 where public.est_admin()$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:1 head_of=ok:1 direction=ok:1',
  'est_admin()');
select tests.matrice($$select 1 where public.est_proprietaire()$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:0 direction=ok:0 proprietaire=ok:1',
  'est_proprietaire()');
select tests.matrice($$select 1 where public.ma_personne() is not null$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:1',
  'ma_personne()');
select tests.matrice($$select 1 where public.je_suis_membre()$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:1 head_of=ok:1 direction=ok:1',
  'je_suis_membre()');

-- Un compte autorisé dont l'adhésion Noyau est clôturée retombe à 0.
update public.adhesion set statut = 'CLOTUREE' where id_personne = '00000000-0000-0000-0002-000000000003';
select is(tests.valeur('membre2', $$select public.mon_niveau()$$), '0', 'Adhésion Noyau clôturée : niveau 0');
update public.adhesion set statut = 'ACTIVE' where id_personne = '00000000-0000-0000-0002-000000000003';

-- ---------- departement ----------
select tests.matrice($$select * from public.departement$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:4 head_of=ok:4 direction=ok:4',
  'departement : lecture');
select tests.matrice($$insert into public.departement (nom) values ('Nouveau')$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=ok:1',
  'departement : ajout par la direction');
select tests.matrice($$update public.departement set description = 'x'$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:0 head_of=ok:0 direction=ok:4',
  'departement : modification par la direction');
select tests.matrice($$delete from public.departement where nom = 'Tech'$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:0 head_of=ok:0 direction=ok:1',
  'departement : suppression par la direction');

-- ---------- fonction : gérée dans Supabase seulement ----------
select tests.matrice($$select * from public.fonction$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:3 head_of=ok:3 direction=ok:3',
  'fonction : lecture');
select tests.matrice($$insert into public.fonction (code, libelle, niveau) values ('ROI', 'Roi', 3)$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501 proprietaire=refus:42501',
  'fonction : aucun ajout');
select tests.matrice($$update public.fonction set niveau = 3$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501 proprietaire=refus:42501',
  'fonction : aucune modification (un Head of ne devient pas direction)');
select tests.matrice($$delete from public.fonction$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'fonction : aucune suppression');

-- ---------- occupation ----------
select tests.matrice($$select id_occupation, id_personne, code_fonction, debut, fin from public.occupation$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:4 head_of=ok:4 direction=ok:4',
  'occupation : lecture des titulaires');
select tests.matrice($$select motif_fin from public.occupation$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'occupation : motif de fin illisible directement');
select tests.matrice($$select * from public.occupation$$,
  'membre=refus:42501 head_of=refus:42501',
  'occupation : « select * » refusé (le motif en fait partie)');
select tests.matrice($$insert into public.occupation (id_personne, code_fonction) values ('00000000-0000-0000-0002-000000000002', 'CHIEF_SUPERVISOR')$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501 proprietaire=refus:42501',
  'occupation : aucun ajout direct (on se nomme pas soi-même)');
select tests.matrice($$update public.occupation set fin = null$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'occupation : aucune modification directe');
select tests.matrice($$delete from public.occupation$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'occupation : aucune suppression');

-- Motifs de fin : direction, ou la personne concernée.
select tests.matrice($$select * from public.motifs_fin('00000000-0000-0000-0002-000000000011')$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:0 head_of=ok:0 direction=ok:1',
  'motifs_fin() d''un autre');
select tests.matrice($$select * from public.motifs_fin('00000000-0000-0000-0002-000000000002')$$,
  'membre=ok:1 membre2=ok:0 head_of=ok:0 direction=ok:1',
  'motifs_fin() : la personne concernée lit le sien');

-- ---------- nommer ----------
select tests.matrice($$select public.nommer('00000000-0000-0000-0002-000000000002', 'HEAD_OF',
    (select id_departement from public.departement where nom = 'Tech'))$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=ok:1 proprietaire=ok:1',
  'nommer() un Head of');
select tests.matrice($$select public.nommer('00000000-0000-0000-0002-000000000002', 'PRESIDENT')$$,
  'membre=refus:42501 head_of=refus:42501 direction=refus:42501 proprietaire=ok:1',
  'nommer() le Président : compte propriétaire seulement');
select tests.matrice($$select public.nommer('00000000-0000-0000-0002-000000000005', 'HEAD_OF',
    (select id_departement from public.departement where nom = 'Tech'))$$,
  'direction=refus:42501',
  'nommer() : jamais soi-même');
select tests.matrice($$select public.nommer('00000000-0000-0000-0002-000000000010', 'HEAD_OF',
    (select id_departement from public.departement where nom = 'Tech'))$$,
  'direction=refus:23514',
  'nommer() : une personne hors du Noyau ne reçoit pas de fonction');

-- ---------- terminer_fonction ----------
select tests.matrice($$select public.terminer_fonction('00000000-0000-0000-0011-000000000001', 'Départ')$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=ok:1',
  'terminer_fonction() d''un Head of');
select tests.matrice($$select public.terminer_fonction('00000000-0000-0000-0011-000000000002', 'Départ')$$,
  'direction=refus:42501 proprietaire=ok:1',
  'terminer_fonction() du Chief Supervisor : propriétaire seulement');
select tests.matrice($$select public.terminer_fonction('00000000-0000-0000-0011-000000000001', '  ')$$,
  'direction=refus:22023',
  'terminer_fonction() : motif obligatoire');

-- ---------- affecter_departement ----------
select tests.matrice($$select public.affecter_departement('00000000-0000-0000-0012-000000000002',
    (select id_departement from public.departement where nom = 'Tech'))$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=ok:1',
  'affecter_departement()');
select tests.matrice($$select public.affecter_departement('00000000-0000-0000-0012-000000000005',
    (select id_departement from public.departement where nom = 'Tech'))$$,
  'direction=refus:42501',
  'affecter_departement() : jamais sa propre affectation');
select tests.matrice($$select public.affecter_departement('00000000-0000-0000-0012-000000000010',
    (select id_departement from public.departement where nom = 'Tech'))$$,
  'direction=refus:22023',
  'affecter_departement() : une adhésion Orbite n''a pas de département');

-- ---------- Listes de l'équipe ----------
select tests.matrice($$select * from public.liste_membres()$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:5 head_of=ok:5 direction=ok:5',
  'liste_membres()');
select tests.matrice($$select * from public.equipe_noyau()$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:5 head_of=ok:5 direction=ok:5',
  'equipe_noyau()');
select tests.matrice($$select public.est_membre('00000000-0000-0000-0002-000000000002')$$,
  'visiteur=refus:42501', 'est_membre() : fermée aux visiteurs');
select tests.matrice($$select public.est_du_noyau('00000000-0000-0000-0002-000000000002')$$,
  'visiteur=refus:42501', 'est_du_noyau() : fermée aux visiteurs');

select * from finish();
rollback;
