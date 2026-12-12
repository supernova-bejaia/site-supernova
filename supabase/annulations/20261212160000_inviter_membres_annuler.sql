-- ANNULATION de la migration 20261212160000_inviter_membres.sql.
--
-- À n'utiliser que si la migration pose problème. Retire les fonctions
-- d'invitation et les tables invitation et acces_retire (vérifié par
-- `node scripts/tests-base/annulation.mjs`). Ce fichier n'est pas dans
-- supabase/migrations/ : il ne s'applique jamais tout seul. Pour l'utiliser,
-- le coller dans l'éditeur SQL de Supabase.
--
-- Les membres déjà invités gardent leur fiche, leur adhésion et leur accès.
-- Les accès retirés restent retirés, mais la liste de ces retraits est
-- perdue : pour en rendre un ensuite, il faut débloquer le compte et
-- l'ajouter à acces_admin dans Supabase.
begin;

drop function public.rendre_acces(uuid);
drop function public.retirer_acces(uuid);
drop function public.accepter_invitation();
drop function public.invitations_en_attente();
drop function public.inviter_membre(text, text, text, text, text, text, text, uuid);
drop function public.compte_jamais_utilise(text);
drop function public.etat_compte(text);
drop function public.acces_personne(uuid);
drop table public.acces_retire;
drop table public.invitation;

delete from supabase_migrations.schema_migrations where version = '20261212160000';

commit;
