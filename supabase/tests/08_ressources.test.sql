-- Ressources utiles (liens de l'équipe).
--
-- Règles : les visiteurs et les comptes sans accès ne voient rien ; toute
-- l'équipe lit ; la direction seule ajoute, modifie et supprime
-- (migration ressources_direction). Seuls les liens https sont acceptés.
begin;
\ir outils.psql
select no_plan();

insert into public.ressource (titre, url, categorie)
values ('Drive', 'https://drive.google.com/x', 'DOCUMENTS');

-- ---------- Lecture ----------
select tests.matrice($$select id_ressource from public.ressource$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:1 head_of=ok:1 direction=ok:1 proprietaire=ok:1',
  'ressource : lecture par l''équipe seulement');

-- ---------- Ajout ----------
select tests.matrice($$insert into public.ressource (titre, url) values ('Site', 'https://supernova.dz')$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=ok:1 proprietaire=ok:1',
  'ressource : ajout (direction et plus)');
select tests.matrice($$insert into public.ressource (titre, url) values ('Piège', 'javascript:alert(1)')$$,
  'direction=refus:23514',
  'ressource : lien javascript: refusé');
select tests.matrice($$insert into public.ressource (titre, url) values ('Clair', 'http://exemple.org')$$,
  'direction=refus:23514',
  'ressource : lien non chiffré refusé');
select tests.matrice($$insert into public.ressource (titre, url, created_at) values ('Date', 'https://a.b', now() - interval '1 year')$$,
  'direction=refus:42501',
  'ressource : la date de création ne se choisit pas');

-- ---------- Modification ----------
select tests.matrice($$update public.ressource set titre = 'Modifié'$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:0 head_of=ok:0 direction=ok:1 proprietaire=ok:1',
  'ressource : modification (direction et plus)');

-- ---------- Suppression ----------
select tests.matrice($$delete from public.ressource$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:0 head_of=ok:0 direction=ok:1',
  'ressource : suppression (direction et plus)');

select * from finish();
rollback;
