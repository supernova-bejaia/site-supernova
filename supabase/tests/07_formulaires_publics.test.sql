-- Formulaires publics : inscrire_orbite et inscrire_evenement, appelables
-- par n'importe qui avec la clé publique du site (sans passer par le site).
--
-- Ce qu'un visiteur ne doit pas pouvoir faire :
--   - réécrire la fiche d'une personne dont il connaît l'email ;
--   - changer le type d'une adhésion (devenir Noyau) ;
--   - envoyer des données piégées (champs trop longs, caractères de
--     contrôle, caractères invisibles qui retournent le texte) ;
--   - s'inscrire à un événement fermé ;
--   - inscrire des personnes en masse.
begin;
\ir outils.psql
select no_plan();

-- Appel du formulaire Orbite avec des valeurs par défaut valides.
create function tests.orbite(p_email text, p_nom text default 'Nom', p_prenom text default 'Prénom',
  p_tel text default '0550123456', p_centres uuid[] default '{}')
returns text language sql as $$
  select format('select public.inscrire_orbite(%L, %L, %L, %L, %L, %L, %L, %L::uuid[])',
    p_nom, p_prenom, p_email, p_tel, 'Université de Béjaïa', 'Informatique', 'L1', p_centres)
$$;

-- ---------- Qui peut appeler ----------
select tests.matrice(tests.orbite('nouveau@test.local'),
  'visiteur=ok:1 sans_acces=ok:1 membre=ok:1 head_of=ok:1 direction=ok:1',
  'inscrire_orbite() : ouverte à tous');
select tests.matrice($$select public.inscrire_evenement('00000000-0000-0000-0004-000000000001', 'Nom', 'Prénom', 'nouveau@test.local')$$,
  'visiteur=ok:1 sans_acces=ok:1 membre=ok:1 head_of=ok:1 direction=ok:1',
  'inscrire_evenement() : ouverte à tous');

-- ---------- Une fiche existante n'est jamais réécrite ----------
select is(tests.executer('visiteur', tests.orbite('OMAR@test.local', 'Pirate', 'Pirate', '0999999999')), 'ok:1',
  'inscrire_orbite() avec l''email d''Omar');
select is((select prenom || ' ' || nom || ' ' || email || ' ' || tel from public.personne
           where id_personne = '00000000-0000-0000-0002-000000000010'),
  'Omar Orbite omar@test.local 0550000010',
  'inscrire_orbite() : nom, prénom, email et téléphone d''une fiche existante intacts');

select is(tests.executer('visiteur', tests.orbite('mia@test.local', 'Pirate', 'Pirate')), 'ok:1',
  'inscrire_orbite() avec l''email d''un membre du Noyau');
select is((select type from public.adhesion where id_personne = '00000000-0000-0000-0002-000000000002'), 'NOYAU',
  'inscrire_orbite() : une adhésion Noyau ne redevient pas Orbite');
select is((select nom from public.personne where id_personne = '00000000-0000-0000-0002-000000000002'), 'Membre',
  'inscrire_orbite() : la fiche du membre est intacte');

select is(tests.executer('visiteur', $$select public.inscrire_evenement('00000000-0000-0000-0004-000000000001',
    'Pirate', 'Pirate', 'malik@test.local', '0999999999')$$), 'ok:1',
  'inscrire_evenement() avec l''email d''un membre');
select is((select prenom || ' ' || nom || ' ' || coalesce(tel, '') from public.personne
           where id_personne = '00000000-0000-0000-0002-000000000003'),
  'Malik Membre 0550000003',
  'inscrire_evenement() : la fiche existante est intacte');

-- ---------- Champs vérifiés par la base ----------
select is(tests.essayer('visiteur', tests.orbite('pas-un-email')), 'refus:22023', 'Email invalide refusé');
select is(tests.essayer('visiteur', tests.orbite('a@b.dz', p_tel => 'abc')), 'refus:22023', 'Téléphone invalide refusé');
select is(tests.essayer('visiteur', tests.orbite('a@b.dz', p_tel => '')), 'refus:22023', 'Téléphone obligatoire pour l''Orbite');
select is(tests.essayer('visiteur', tests.orbite('a@b.dz', p_nom => repeat('x', 101))), 'refus:22023', 'Nom trop long refusé');
select is(tests.essayer('visiteur', tests.orbite('a@b.dz', p_nom => '   ')), 'refus:22023', 'Nom vide refusé');
select is(tests.essayer('visiteur', tests.orbite(repeat('x', 250) || '@b.dz')), 'refus:22023', 'Email trop long refusé');
select is(tests.essayer('visiteur', tests.orbite('a@b.dz',
    p_centres => array(select gen_random_uuid() from generate_series(1, 31)))), 'refus:22023',
  'Plus de 30 centres d''intérêt refusés');
select is(tests.essayer('visiteur', $$select public.inscrire_orbite('Nom', 'Prénom', 'a@b.dz', '0550123456',
    'U', 'F', 'L1', '{}', repeat('x', 2001))$$), 'refus:22023', 'Attentes trop longues refusées');

-- Données piégées : caractères de contrôle refusés, caractères invisibles
-- de mise en forme (retournement du texte…) retirés.
select is(tests.essayer('visiteur', tests.orbite('a@b.dz', p_nom => E'Nom\nAutre ligne')), 'refus:22023',
  'Saut de ligne dans un nom refusé');
select is(tests.essayer('visiteur', tests.orbite('a@b.dz', p_prenom => E'Pr\u0007nom')), 'refus:22023',
  'Caractère de contrôle dans un prénom refusé');
select is(tests.executer('visiteur', tests.orbite('invisible@test.local', p_nom => E'‮esrever‬')), 'ok:1',
  'Nom avec caractères de retournement accepté…');
select is((select nom from public.personne where email = 'invisible@test.local'), 'esrever',
  '… mais enregistré sans eux');
select is(tests.essayer('visiteur', $$select public.inscrire_evenement('00000000-0000-0000-0004-000000000001',
    E'Nom\r', 'Prénom', 'b@b.dz')$$), 'refus:22023',
  'inscrire_evenement() : caractère de contrôle refusé');
select is(tests.executer('visiteur', tests.orbite('html@test.local', p_nom => '<script>alert(1)</script>')), 'ok:1',
  'Du HTML dans un nom est stocké tel quel (le site ne l''interprète jamais)');

-- ---------- Événements fermés ----------
select is(tests.essayer('visiteur', $$select public.inscrire_evenement('00000000-0000-0000-0004-000000000002', 'N', 'P', 'a@b.dz')$$),
  'refus:P0001', 'inscrire_evenement() : brouillon fermé');
select is(tests.essayer('visiteur', $$select public.inscrire_evenement('00000000-0000-0000-0004-000000000004', 'N', 'P', 'a@b.dz')$$),
  'refus:P0001', 'inscrire_evenement() : événement passé fermé');
select is(tests.essayer('visiteur', $$select public.inscrire_evenement('00000000-0000-0000-0004-000000000005', 'N', 'P', 'a@b.dz')$$),
  'refus:P0001', 'inscrire_evenement() : événement sans inscription fermé');
select is(tests.essayer('visiteur', $$select public.inscrire_evenement(gen_random_uuid(), 'N', 'P', 'a@b.dz')$$),
  'refus:P0001', 'inscrire_evenement() : événement inconnu fermé');
update public.evenement set statut = 'ANNULE', inscription_requise = true where slug = 'e5';
select is(tests.essayer('visiteur', $$select public.inscrire_evenement('00000000-0000-0000-0004-000000000005', 'N', 'P', 'a@b.dz')$$),
  'refus:P0001', 'inscrire_evenement() : événement annulé fermé');

-- ---------- Inscriptions en masse ----------
-- Une même adresse : 5 envois par heure au plus.
select is(tests.executer('visiteur', tests.orbite('repete@test.local')), 'ok:1', 'Même email : envoi ' || n)
from generate_series(1, 5) as n;
select is(tests.essayer('visiteur', tests.orbite('repete@test.local')), 'refus:P0001',
  'Même email : le 6e envoi dans l''heure est refusé');
select is(tests.essayer('visiteur', tests.orbite('autre@test.local')), 'ok:1',
  'Une autre adresse passe toujours');

-- Tout le site : 300 inscriptions en 10 minutes au plus.
insert into prive.tentative_inscription (cle)
select 'remplissage:' || n from generate_series(1, 300) as n;
select is(tests.essayer('visiteur', tests.orbite('flot@test.local')), 'refus:P0001',
  'Au-delà de 300 inscriptions en 10 minutes, le formulaire Orbite attend');
select is(tests.essayer('visiteur', $$select public.inscrire_evenement('00000000-0000-0000-0004-000000000001', 'N', 'P', 'flot@test.local')$$),
  'refus:P0001', 'Au-delà de 300 inscriptions en 10 minutes, les événements attendent aussi');
update prive.tentative_inscription set moment = now() - interval '11 minutes' where cle like 'remplissage:%';
select is(tests.essayer('visiteur', tests.orbite('flot@test.local')), 'ok:1',
  'Dix minutes plus tard, le formulaire rouvre');

-- Le compteur ne garde pas les emails en clair et reste fermé au site.
select is((select count(*)::int from prive.tentative_inscription where cle like '%@%'), 0,
  'Compteur : aucun email en clair');
select tests.matrice($$select * from prive.tentative_inscription$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'Compteur : illisible depuis le site');

select * from finish();
rollback;
