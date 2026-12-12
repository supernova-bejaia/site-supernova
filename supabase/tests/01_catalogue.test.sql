-- Garde-fous généraux, valables pour toute la base : ils échouent si une
-- migration future oublie la RLS ou laisse une table ou une fonction
-- ouverte aux visiteurs.
begin;
\ir outils.psql
select no_plan();

-- La liste des tables : une nouvelle table doit être ajoutée ici, avec ses
-- propres tests de droits.
select is(
  (select string_agg(c.relname, ' ' order by c.relname)
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p')),
  'acces_admin acces_contact acces_retire adhesion article centre_interet contact contact_organisation '
  'coordonnee_contact departement evenement fonction inscription_evenement interet_adhesion invitation '
  'occupation partenaire_evenement personne photo_evenement ressource saison sortie suivi_evenement',
  'Tables connues (toute nouvelle table a ses tests)'
);

select is(
  (select string_agg(c.relname, ' ' order by c.relname)
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity),
  null,
  'RLS activée sur toutes les tables'
);

select is(
  (select string_agg(c.relname, ' ' order by c.relname)
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('v', 'm')),
  null,
  'Aucune vue dans public (une vue contournerait la RLS)'
);

-- Visiteur : aucune écriture directe, lecture de quatre tables seulement.
select is(
  (select string_agg(c.relname || ':' || p.droit, ' ' order by c.relname, p.droit)
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   cross join unnest(array['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) as p(droit)
   where n.nspname = 'public' and c.relkind = 'r'
     and (has_table_privilege('anon', c.oid, p.droit)
          or (p.droit in ('INSERT', 'UPDATE') and has_any_column_privilege('anon', c.oid, p.droit)))),
  null,
  'Visiteur : aucun droit d''écriture sur aucune table'
);

select is(
  (select string_agg(c.relname, ' ' order by c.relname)
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r'
     and has_any_column_privilege('anon', c.oid, 'SELECT')),
  'article centre_interet evenement photo_evenement',
  'Visiteur : lecture possible sur quatre tables seulement (puis filtrée par la RLS)'
);

-- Comptes connectés : jamais de vidage, de références ni de déclencheurs.
select is(
  (select string_agg(c.relname || ':' || p.droit, ' ' order by c.relname, p.droit)
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   cross join unnest(array['TRUNCATE', 'REFERENCES', 'TRIGGER']) as p(droit)
   where n.nspname = 'public' and c.relkind = 'r'
     and has_table_privilege('authenticated', c.oid, p.droit)),
  null,
  'Comptes connectés : ni TRUNCATE, ni REFERENCES, ni TRIGGER'
);

-- Fonctions ouvertes aux visiteurs : les deux formulaires publics, et la
-- vérification sans_coordonnees (pure, utilisée par des contraintes).
select is(
  (select string_agg(distinct p.proname, ' ' order by p.proname)
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'EXECUTE')),
  'inscrire_evenement inscrire_orbite sans_coordonnees',
  'Visiteur : trois fonctions exécutables, pas une de plus'
);

-- Fonctions internes : personne ne les appelle directement.
select is(
  (select string_agg(distinct p.proname, ' ' order by p.proname)
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname in ('trouver_ou_creer_personne', 'maj_updated_at', 'verifier_occupation',
                       'verifier_responsable_evenement', 'proteger_engagement_contact',
                       'reconduire_adhesions_orbite', 'texte_propre',
                       'contact_supprime_garder_partenaires', 'verifier_sortie')
     and (has_function_privilege('authenticated', p.oid, 'EXECUTE')
          or has_function_privilege('anon', p.oid, 'EXECUTE'))),
  null,
  'Fonctions internes et déclencheurs : inaccessibles aux rôles du site'
);

-- Toute fonction SECURITY DEFINER fixe son search_path (sinon, un objet
-- créé ailleurs pourrait être appelé avec les droits du propriétaire).
select is(
  (select string_agg(p.proname, ' ' order by p.proname)
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prosecdef
     and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')),
  null,
  'SECURITY DEFINER : search_path fixé partout'
);

select * from finish();
rollback;
