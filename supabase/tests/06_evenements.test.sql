-- Événements, photos, bilan, partenaires, inscriptions.
--
-- E1 publié à venir avec inscription, E2 brouillon de Mia (membre), E3
-- brouillon de Malik (membre2), E4 terminé, E5 publié sans inscription.
-- Photos : PH1 validée (E1), PH2 non validée (E1), PH3 validée d'un brouillon (E2).
-- Partenaires de E1 : PE1 organisation, PE2 contact privé C3 de Malik.
--
-- Règles (docs/modele-de-donnees.md, « Qui fait quoi ») : un visiteur lit
-- les événements publiés et leurs photos validées, et s'inscrit ; le suivi,
-- les partenaires et les inscriptions restent à l'équipe ; email et
-- téléphone des inscrits : direction seulement.
begin;
\ir outils.psql
select no_plan();

-- ---------- evenement ----------
select tests.matrice($$select id_evenement from public.evenement$$,
  'visiteur=ok:3 sans_acces=ok:3 membre=ok:5 head_of=ok:5 direction=ok:5',
  'evenement : lecture (public : publiés, annulés, terminés)');
select tests.matrice($$select 1 from public.evenement where slug = 'e2'$$,
  'visiteur=ok:0 sans_acces=ok:0 membre=ok:1',
  'evenement : un brouillon reste invisible');
select tests.matrice($$select id_auteur from public.evenement$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'evenement : auteur illisible');
select tests.matrice($$insert into public.evenement (slug, titre, lieu_nom, lieu_ville, debut) values ('n', 'Nouveau', 'L', 'V', now())$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=ok:1 head_of=ok:1 direction=ok:1',
  'evenement : créer un brouillon');
select tests.matrice($$insert into public.evenement (slug, titre, lieu_nom, lieu_ville, debut, statut, published_at) values ('n', 'N', 'L', 'V', now(), 'PUBLIE', now())$$,
  'membre=refus:42501 head_of=ok:1',
  'evenement : publier directement (Head of et plus)');
select tests.matrice($$update public.evenement set titre = 'X' where slug = 'e2'$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:1 membre2=ok:0 head_of=ok:1 direction=ok:1',
  'evenement : modifier le brouillon de Mia');
select tests.matrice($$update public.evenement set titre = 'X' where slug = 'e1'$$,
  'membre=ok:0 head_of=ok:1 direction=ok:1',
  'evenement : modifier un événement publié (Head of et plus)');
select tests.matrice($$update public.evenement set statut = 'PUBLIE', published_at = now() where slug = 'e2'$$,
  'membre=refus:42501 head_of=ok:1',
  'evenement : publier (Head of et plus)');
select tests.matrice($$update public.evenement set statut = 'ANNULE' where slug = 'e1'$$,
  'membre=ok:0 head_of=ok:1',
  'evenement : annuler (Head of et plus)');
select tests.matrice($$update public.evenement set id_auteur = auth.uid()$$,
  'membre=refus:42501 head_of=refus:42501',
  'evenement : l''auteur ne se change pas');
select tests.matrice($$delete from public.evenement where slug = 'e2'$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:1 membre2=ok:0 head_of=ok:0 direction=ok:1',
  'evenement : supprimer un brouillon jamais publié (auteur ou direction)');
select tests.matrice($$delete from public.evenement where slug = 'e1'$$,
  'membre=ok:0 head_of=ok:0 direction=ok:1',
  'evenement : supprimer un événement publié (direction)');
select tests.matrice($$select * from public.mes_evenements()$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:1 head_of=ok:3',
  'mes_evenements()');
select tests.matrice($$select 1 where public.peut_modifier_evenement('00000000-0000-0000-0004-000000000002')$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:1 membre2=ok:0 head_of=ok:1',
  'peut_modifier_evenement()');

-- ---------- photo_evenement ----------
select tests.matrice($$select * from public.photo_evenement$$,
  'visiteur=ok:1 sans_acces=ok:1 membre=ok:3 head_of=ok:3 direction=ok:3',
  'photo_evenement : public = validées d''un événement publié');
select tests.matrice($$insert into public.photo_evenement (id_evenement, chemin, texte_alternatif, ordre)
    values ('00000000-0000-0000-0004-000000000001', 'e1/n.webp', 'Nouvelle', 5)$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=ok:1 head_of=ok:1 direction=ok:1',
  'photo_evenement : envoi par un membre');
select tests.matrice($$insert into public.photo_evenement (id_evenement, chemin, texte_alternatif, ordre, validee)
    values ('00000000-0000-0000-0004-000000000001', 'e1/n.webp', 'Nouvelle', 5, true)$$,
  'membre=refus:42501 head_of=ok:1',
  'photo_evenement : un membre n''envoie pas une photo déjà validée');
select tests.matrice($$update public.photo_evenement set validee = true$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:0 head_of=ok:3 direction=ok:3',
  'photo_evenement : valider (Head of et plus)');
select tests.matrice($$update public.photo_evenement set chemin = 'ailleurs.webp'$$,
  'head_of=refus:42501',
  'photo_evenement : le fichier ne change pas');
select tests.matrice($$delete from public.photo_evenement$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:0 head_of=ok:3 direction=ok:3',
  'photo_evenement : supprimer (Head of et plus)');

-- ---------- suivi_evenement (bilan) ----------
select tests.matrice($$select * from public.suivi_evenement$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:1 head_of=ok:1 direction=ok:1',
  'suivi_evenement : lecture par l''équipe seulement');
select tests.matrice($$insert into public.suivi_evenement (id_evenement, difficultes) values ('00000000-0000-0000-0004-000000000002', 'x')$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=ok:1 membre2=refus:42501 head_of=ok:1',
  'suivi_evenement : bilan d''un brouillon (son auteur ou un Head of)');
select tests.matrice($$update public.suivi_evenement set difficultes = 'y'$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:0 head_of=ok:1 direction=ok:1',
  'suivi_evenement : bilan d''un événement publié (Head of et plus)');
select tests.matrice($$update public.suivi_evenement set id_responsable = '00000000-0000-0000-0002-000000000010'$$,
  'head_of=refus:23514',
  'suivi_evenement : le responsable est un membre du Noyau');
select tests.matrice($$delete from public.suivi_evenement$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'suivi_evenement : aucune suppression directe');

-- ---------- partenaire_evenement ----------
select tests.matrice($$select * from public.partenaire_evenement$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:1 membre2=ok:2 head_of=ok:1 direction=ok:1',
  'partenaire_evenement : un lien vers un contact privé n''est vu que de son référent');
select tests.matrice($$insert into public.partenaire_evenement (id_evenement, organisation, role) values ('00000000-0000-0000-0004-000000000001', 'Org', 'SPONSOR')$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=ok:1 direction=ok:1',
  'partenaire_evenement : ajout sur un événement publié (Head of et plus)');
select tests.matrice($$insert into public.partenaire_evenement (id_evenement, organisation, role) values ('00000000-0000-0000-0004-000000000002', 'Org', 'SPONSOR')$$,
  'membre=ok:1 membre2=refus:42501',
  'partenaire_evenement : ajout sur son brouillon');
select tests.matrice($$insert into public.partenaire_evenement (id_evenement, id_contact, role) values ('00000000-0000-0000-0004-000000000001', '00000000-0000-0000-0006-000000000003', 'PARTENAIRE')$$,
  'head_of=refus:42501 direction=refus:42501',
  'partenaire_evenement : pas de lien vers un contact privé qu''on ne voit pas');
select tests.matrice($$update public.partenaire_evenement set role = 'AUTRE' where id_contact is null$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:0 head_of=ok:1 direction=ok:1',
  'partenaire_evenement : modification (Head of et plus)');
select tests.matrice($$update public.partenaire_evenement set id_contact = null, organisation = 'Effacé'$$,
  'membre=ok:0 head_of=ok:1 direction=ok:1 membre2=ok:0',
  'partenaire_evenement : un lien vers un contact privé invisible ne se modifie pas en aveugle');
select tests.matrice($$delete from public.partenaire_evenement$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:0 head_of=ok:1 direction=ok:1',
  'partenaire_evenement : retrait (Head of et plus), jamais d''un lien invisible');
select tests.matrice($$insert into public.partenaire_evenement (id_evenement, organisation, role, note) values ('00000000-0000-0000-0004-000000000002', 'Org', 'SPONSOR', 'tel 0550 11 22 33')$$,
  'membre=refus:23514',
  'partenaire_evenement : aucune coordonnée dans la note');

-- ---------- inscription_evenement ----------
select tests.matrice($$select * from public.inscription_evenement$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:1 head_of=ok:1 direction=ok:1',
  'inscription_evenement : lecture par l''équipe');
select tests.matrice($$insert into public.inscription_evenement (id_evenement, id_personne, origine)
    values ('00000000-0000-0000-0004-000000000001', '00000000-0000-0000-0002-000000000011', 'EQUIPE')$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'inscription_evenement : aucun ajout direct (fonctions seulement)');
select tests.matrice($$update public.inscription_evenement set statut = 'PRESENT'$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:1 head_of=ok:1 direction=ok:1',
  'inscription_evenement : pointage par tout membre');
select tests.matrice($$update public.inscription_evenement set id_personne = '00000000-0000-0000-0002-000000000011'$$,
  'membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'inscription_evenement : seule la présence change');
select tests.matrice($$delete from public.inscription_evenement$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:0 head_of=ok:1 direction=ok:1',
  'inscription_evenement : retrait (Head of et plus)');

-- ---------- Fonctions de l'équipe ----------
select tests.matrice($$select * from public.inscrits_evenement('00000000-0000-0000-0004-000000000001')$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:1 head_of=ok:1 direction=ok:1',
  'inscrits_evenement() : noms des inscrits');
select tests.matrice($$select * from public.coordonnees_inscrits('00000000-0000-0000-0004-000000000001')$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=ok:1',
  'coordonnees_inscrits() : direction seulement');
select tests.matrice($$select public.ajouter_participant('00000000-0000-0000-0004-000000000001', 'Nouvelle', 'Personne', 'nouvelle@test.local')$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=ok:1 head_of=ok:1 direction=ok:1',
  'ajouter_participant()');
select tests.matrice($$select public.ajouter_participant('00000000-0000-0000-0004-000000000001', 'Nouvelle', 'Personne', 'nouvelle@test.local', null, 'ABSENT')$$,
  'membre=refus:22023',
  'ajouter_participant() : statut inscrit ou présent seulement');
select tests.matrice($$select public.trouver_ou_creer_personne('A', 'B', 'ab@test.local', null)$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'trouver_ou_creer_personne() : fonction interne');

-- Ajouter un participant connu ne réécrit pas sa fiche.
select is(tests.executer('membre', $$select public.ajouter_participant('00000000-0000-0000-0004-000000000001',
    'Faux', 'Nom', 'OMAR@test.local', '0000000000')$$), 'ok:1', 'ajouter_participant() avec l''email d''Omar');
select is((select prenom || ' ' || nom || ' ' || tel from public.personne where id_personne = '00000000-0000-0000-0002-000000000010'),
  'Omar Orbite 0550000010', 'ajouter_participant() : la fiche existante est intacte');

-- ---------- Stockage « evenements » ----------
select tests.matrice($$select * from storage.objects where bucket_id = 'evenements'$$,
  'visiteur=ok:0 sans_acces=ok:0 membre=ok:1 head_of=ok:1',
  'stockage evenements : liste réservée à l''équipe');
select tests.matrice($$insert into storage.objects (bucket_id, name, owner_id) values ('evenements', 'x/n.webp', auth.uid()::text)$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=ok:1 head_of=ok:1',
  'stockage evenements : envoi par un membre');
select tests.matrice($$delete from storage.objects where bucket_id = 'evenements'$$,
  'visiteur=ok:0 sans_acces=ok:0 membre=ok:1 membre2=ok:0 head_of=ok:1',
  'stockage evenements : suppression par son auteur ou un Head of');

select * from finish();
rollback;
