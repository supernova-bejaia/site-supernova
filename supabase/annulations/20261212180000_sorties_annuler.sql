-- ANNULATION de la migration 20261212180000_sorties.sql.
--
-- À n'utiliser que si la migration pose problème. Retire la table sortie et
-- ses fonctions (vérifié par `node scripts/tests-base/annulation.mjs`). Ce
-- fichier n'est pas dans supabase/migrations/ : il ne s'applique jamais tout
-- seul. Pour l'utiliser, le coller dans l'éditeur SQL de Supabase.
--
-- ATTENTION : toutes les idées et toutes les fiches de sortie sont perdues.
-- Les exporter avant (Supabase > Table Editor > sortie > Export).
begin;

drop function public.noms_sorties();
drop function public.refaire_sortie(uuid);
drop table public.sortie;
drop function public.verifier_sortie();
drop function public.gere_sorties();

delete from supabase_migrations.schema_migrations where version = '20261212180000';

commit;
