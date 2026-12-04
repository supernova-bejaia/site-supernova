-- Carnet de contacts.
--
-- C1 Équipe, C2 Restreint (accès donné à Mia), C3 Privé : référent Malik
-- (membre2). C4 Privé : référent Alex, ancien membre.
--
-- Règles :
--   Équipe    : fiche et coordonnées pour tous les membres ;
--   Restreint : fiche pour tous ; coordonnées au référent et aux membres
--               qu'il autorise (ni Head of ni direction sans accès) ;
--   Privé     : tout au référent seul, direction comprise ;
--   modification : le référent ; un Head of ou la direction pour une fiche
--               Équipe ou Restreint, sans changer visibilité ni conditions,
--               et les coordonnées d'un contact Équipe seulement ;
--   suppression : le référent ; la direction (hors privé) ;
--   aucune coordonnée dans les notes ; les visiteurs n'ont aucun droit.
begin;
\ir outils.psql
select no_plan();

-- ---------- contact ----------
select tests.matrice($$select id_contact from public.contact$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:2 membre2=ok:3 head_of=ok:2 direction=ok:2 proprietaire=ok:2',
  'contact : lecture (un contact privé n''est vu que de son référent)');
select tests.matrice($$select 1 from public.contact where visibilite = 'PRIVE'$$,
  'membre=ok:0 head_of=ok:0 direction=ok:0 membre2=ok:1',
  'contact privé : invisible pour la direction');
select tests.matrice($$insert into public.contact (nom, lieu_rencontre) values ('Nouveau', 'Ici')$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=ok:1 head_of=ok:1 direction=ok:1',
  'contact : ajout par un membre');
select tests.matrice($$insert into public.contact (nom, lieu_rencontre, referent) values ('Nouveau', 'Ici', '00000000-0000-0000-0002-000000000003')$$,
  'membre=refus:42501',
  'contact : le référent n''est pas choisi par le formulaire');
select tests.matrice($$insert into public.contact (nom, lieu_rencontre, notes) values ('Nouveau', 'Ici', 'appeler le 0550 12 34 56')$$,
  'membre=refus:23514',
  'contact : un numéro dans les notes est refusé');
select tests.matrice($$insert into public.contact (nom, lieu_rencontre, conditions) values ('Nouveau', 'Ici', 'écrire à a@b.dz')$$,
  'membre=refus:23514',
  'contact : un email dans les conditions est refusé');

select tests.matrice($$update public.contact set lieu_rencontre = 'Ailleurs' where id_contact = '00000000-0000-0000-0006-000000000001'$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:0 membre2=ok:1 head_of=ok:1 direction=ok:1',
  'contact Équipe d''un autre : modifié par le référent, un Head of ou la direction');
select tests.matrice($$update public.contact set lieu_rencontre = 'Ailleurs' where id_contact = '00000000-0000-0000-0006-000000000002'$$,
  'membre=ok:0 membre2=ok:1 head_of=ok:1 direction=ok:1',
  'contact Restreint d''un autre : idem');
select tests.matrice($$update public.contact set lieu_rencontre = 'Ailleurs' where id_contact = '00000000-0000-0000-0006-000000000003'$$,
  'membre=ok:0 membre2=ok:1 head_of=ok:0 direction=ok:0',
  'contact Privé : modifié par son référent seulement');
select tests.matrice($$update public.contact set visibilite = 'EQUIPE' where id_contact = '00000000-0000-0000-0006-000000000002'$$,
  'membre2=ok:1 head_of=refus:42501 direction=refus:42501',
  'contact : seul le référent change la visibilité');
select tests.matrice($$update public.contact set conditions = 'Aucune' where id_contact = '00000000-0000-0000-0006-000000000001'$$,
  'membre2=ok:1 head_of=refus:42501 direction=refus:42501',
  'contact : seul le référent change les conditions');
select tests.matrice($$update public.contact set referent = '00000000-0000-0000-0002-000000000002'$$,
  'membre=refus:42501 membre2=refus:42501 direction=refus:42501',
  'contact : le référent ne change pas directement');

select tests.matrice($$delete from public.contact where id_contact = '00000000-0000-0000-0006-000000000001'$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:0 head_of=ok:0 membre2=ok:1 direction=ok:1',
  'contact Équipe : supprimé par le référent ou la direction');
select tests.matrice($$delete from public.contact where id_contact = '00000000-0000-0000-0006-000000000003'$$,
  'membre=ok:0 head_of=ok:0 direction=ok:0 membre2=ok:1',
  'contact Privé : supprimé par son référent seulement');

-- ---------- contact_organisation ----------
select tests.matrice($$select * from public.contact_organisation$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:2 membre2=ok:3 head_of=ok:2 direction=ok:2',
  'contact_organisation : lecture si la fiche est visible');
select tests.matrice($$insert into public.contact_organisation (id_contact, organisation) values ('00000000-0000-0000-0006-000000000002', 'Autre org')$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 membre2=ok:1 head_of=ok:1 direction=ok:1',
  'contact_organisation : ajout sur un contact Restreint');
select tests.matrice($$insert into public.contact_organisation (id_contact, organisation) values ('00000000-0000-0000-0006-000000000003', 'Autre org')$$,
  'membre=refus:42501 head_of=refus:42501 direction=refus:42501 membre2=ok:1',
  'contact_organisation : ajout sur un contact Privé (référent seul)');
select tests.matrice($$update public.contact_organisation set poste = 'Directeur'$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:0 head_of=ok:2 membre2=ok:3',
  'contact_organisation : modification');
select tests.matrice($$delete from public.contact_organisation$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:0 head_of=ok:2 direction=ok:2 membre2=ok:3',
  'contact_organisation : suppression');

-- ---------- coordonnee_contact ----------
select tests.matrice($$select * from public.coordonnee_contact$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:2 membre2=ok:3 head_of=ok:1 direction=ok:1 proprietaire=ok:1',
  'coordonnee_contact : lecture (Restreint : référent et membres autorisés seulement)');
select tests.matrice($$select 1 from public.coordonnee_contact where id_contact = '00000000-0000-0000-0006-000000000002'$$,
  'membre=ok:1 head_of=ok:0 direction=ok:0 membre2=ok:1',
  'coordonnées d''un contact Restreint : ni Head of ni direction sans accès');
select tests.matrice($$select 1 from public.coordonnee_contact where id_contact = '00000000-0000-0000-0006-000000000003'$$,
  'membre=ok:0 head_of=ok:0 direction=ok:0 proprietaire=ok:0 membre2=ok:1',
  'coordonnées d''un contact Privé : référent seul');
select tests.matrice($$insert into public.coordonnee_contact (id_contact, type, valeur) values ('00000000-0000-0000-0006-000000000001', 'EMAIL', 'nouveau@test.local')$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=ok:1 direction=ok:1 membre2=ok:1',
  'coordonnée ajoutée à un contact Équipe');
select tests.matrice($$insert into public.coordonnee_contact (id_contact, type, valeur) values ('00000000-0000-0000-0006-000000000002', 'EMAIL', 'nouveau@test.local')$$,
  'membre=refus:42501 head_of=refus:42501 direction=refus:42501 membre2=ok:1',
  'coordonnée ajoutée à un contact Restreint : référent seul');
select tests.matrice($$update public.coordonnee_contact set libelle = 'pro'$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:0 head_of=ok:1 direction=ok:1 membre2=ok:3',
  'coordonnee_contact : modification');
select tests.matrice($$delete from public.coordonnee_contact$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:0 head_of=ok:1 direction=ok:1 membre2=ok:3',
  'coordonnee_contact : suppression');
select tests.matrice($$insert into public.coordonnee_contact (id_contact, type, valeur) values ('00000000-0000-0000-0006-000000000001', 'EMAIL', 'pas-un-email')$$,
  'membre2=refus:23514',
  'coordonnee_contact : format vérifié');

-- ---------- acces_contact ----------
select tests.matrice($$select * from public.acces_contact$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:1 membre2=ok:1 head_of=ok:0 direction=ok:0',
  'acces_contact : le référent et le membre concerné');
select tests.matrice($$insert into public.acces_contact (id_contact, id_membre) values ('00000000-0000-0000-0006-000000000002', '00000000-0000-0000-0002-000000000004')$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501 membre2=ok:1',
  'acces_contact : seul le référent donne un accès');
select tests.matrice($$insert into public.acces_contact (id_contact, id_membre) values ('00000000-0000-0000-0006-000000000003', '00000000-0000-0000-0002-000000000004')$$,
  'membre2=refus:42501',
  'acces_contact : pas d''accès sur un contact Privé');
select tests.matrice($$insert into public.acces_contact (id_contact, id_membre) values ('00000000-0000-0000-0006-000000000002', '00000000-0000-0000-0002-000000000010')$$,
  'membre2=refus:42501',
  'acces_contact : jamais à une personne hors du Noyau');
select tests.matrice($$insert into public.acces_contact (id_contact, id_membre, accorde_par) values ('00000000-0000-0000-0006-000000000002', '00000000-0000-0000-0002-000000000004', '00000000-0000-0000-0002-000000000005')$$,
  'membre2=refus:42501',
  'acces_contact : « accordé par » rempli par la base');
select tests.matrice($$delete from public.acces_contact$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:0 head_of=ok:0 direction=ok:0 membre2=ok:1',
  'acces_contact : retrait par le référent');
select tests.matrice($$update public.acces_contact set id_membre = '00000000-0000-0000-0002-000000000004'$$,
  'membre=refus:42501 membre2=refus:42501',
  'acces_contact : pas de modification');

-- ---------- Fonctions du carnet ----------
select tests.matrice($$select public.ajouter_contact('Nom', 'Lieu', null, 'EQUIPE', p_telephones => array['0550111111'])$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=ok:1 head_of=ok:1 direction=ok:1',
  'ajouter_contact()');
select tests.matrice($$select public.ajouter_contact('Nom', 'Lieu', null, 'EQUIPE')$$,
  'membre=refus:22023',
  'ajouter_contact() : au moins un téléphone ou un email');
select tests.matrice($$select public.modifier_contact('00000000-0000-0000-0006-000000000003', 'Nom', 'Lieu', null, 'PRIVE')$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501 membre2=ok:1',
  'modifier_contact() d''un contact Privé');
select tests.matrice($$select public.modifier_contact('00000000-0000-0000-0006-000000000002', 'Nom', 'Lieu', null, 'RESTREINT',
    p_modifier_coordonnees => true, p_emails => array['vole@test.local'])$$,
  'head_of=refus:42501 membre2=ok:1',
  'modifier_contact() : un Head of ne remplace pas les coordonnées d''un contact Restreint');
select tests.matrice($$select public.transferer_contact('00000000-0000-0000-0006-000000000003', '00000000-0000-0000-0002-000000000002')$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501 membre2=ok:1',
  'transferer_contact() : référent seul');
select tests.matrice($$select public.transferer_contact('00000000-0000-0000-0006-000000000001', '00000000-0000-0000-0002-000000000010')$$,
  'membre2=refus:22023',
  'transferer_contact() : vers un membre seulement');
select tests.matrice($$select public.transferer_contacts_de('00000000-0000-0000-0002-000000000011', '00000000-0000-0000-0002-000000000002')$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=ok:1',
  'transferer_contacts_de() un ancien membre : direction');
select tests.matrice($$select public.transferer_contacts_de('00000000-0000-0000-0002-000000000003', '00000000-0000-0000-0002-000000000002')$$,
  'direction=refus:22023',
  'transferer_contacts_de() : pas les contacts d''un membre actuel');
select tests.matrice($$select * from public.liste_membres() where public.peut_voir_contact('00000000-0000-0000-0006-000000000003')$$,
  'membre=ok:0 direction=ok:0 membre2=ok:5',
  'peut_voir_contact() sur un contact Privé');
select tests.matrice($$select 1 where public.peut_voir_coordonnees('00000000-0000-0000-0006-000000000002')$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:1 head_of=ok:0 direction=ok:0',
  'peut_voir_coordonnees() sur un contact Restreint');

-- Supprimer un contact lié comme partenaire d'un événement : le lien reste,
-- sans rien révéler du contact.
select is(tests.executer('membre2', $$delete from public.contact where id_contact = '00000000-0000-0000-0006-000000000003'$$), 'ok:1',
  'contact Privé lié à un événement : son référent le supprime');
select is((select coalesce(organisation, '<vide>') || ' / ' || coalesce(id_contact::text, 'sans contact')
           from public.partenaire_evenement where id_lien = '00000000-0000-0000-0009-000000000002'),
  'Contact retiré du carnet / sans contact',
  'le lien de partenaire reste, avec une mention neutre');

select * from finish();
rollback;
