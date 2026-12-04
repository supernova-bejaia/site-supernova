-- Articles et images de couverture.
--
-- Règles : tout le monde lit les articles publiés ; l'équipe lit tout ;
-- un membre écrit des brouillons et modifie les siens ; un Head of modifie,
-- publie, archive tout ; la direction supprime ; un membre supprime ses
-- brouillons jamais publiés ; l'auteur (id_auteur) n'est lisible par personne.
-- Images : envoi par un membre ; remplacement et suppression par un Head of
-- ou par celui qui a envoyé l'image.
--
-- A1 publié (Hana), A2 brouillon de Mia (membre), A3 brouillon de Malik
-- (membre2), A4 archivé.
begin;
\ir outils.psql
select no_plan();

-- ---------- Lecture ----------
select tests.matrice($$select id_article from public.article$$,
  'visiteur=ok:1 sans_acces=ok:1 membre=ok:4 head_of=ok:4 direction=ok:4',
  'article : lecture (public : les publiés)');
select tests.matrice($$select 1 from public.article where slug = 'brouillon'$$,
  'visiteur=ok:0 sans_acces=ok:0 membre=ok:1',
  'article : un brouillon reste invisible même si l''on devine son adresse');
select tests.matrice($$select id_auteur from public.article$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'article : auteur illisible');
select tests.matrice($$select * from public.mes_articles()$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:1 membre2=ok:1 head_of=ok:2',
  'mes_articles()');

-- ---------- Création ----------
select tests.matrice($$insert into public.article (titre, slug) values ('Nouveau', 'nouveau')$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=ok:1 head_of=ok:1 direction=ok:1',
  'article : créer un brouillon');
select tests.matrice($$insert into public.article (titre, slug, statut, published_at) values ('Direct', 'direct', 'PUBLIE', now())$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=refus:42501 head_of=ok:1 direction=ok:1',
  'article : publier directement (Head of et plus)');
select tests.matrice($$insert into public.article (titre, slug, id_auteur) values ('Usurpé', 'usurpe', '00000000-0000-0000-0001-000000000004')$$,
  'membre=refus:42501 head_of=refus:42501',
  'article : personne ne choisit l''auteur');

-- ---------- Modification ----------
select tests.matrice($$update public.article set titre = 'Modifié' where slug = 'brouillon'$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:1 membre2=ok:0 head_of=ok:1 direction=ok:1',
  'article : modifier le brouillon de Mia');
select tests.matrice($$update public.article set titre = 'Modifié' where slug = 'publie'$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:0 head_of=ok:1 direction=ok:1',
  'article : modifier un article publié (Head of et plus)');
select tests.matrice($$update public.article set statut = 'PUBLIE', published_at = now() where slug = 'brouillon'$$,
  'membre=refus:42501 head_of=ok:1',
  'article : un membre ne publie pas son brouillon');
select tests.matrice($$update public.article set statut = 'BROUILLON' where slug = 'publie'$$,
  'membre=ok:0 head_of=ok:1',
  'article : dépublier (Head of et plus)');
select tests.matrice($$update public.article set statut = 'ARCHIVE' where slug = 'publie'$$,
  'membre=ok:0 head_of=ok:1 direction=ok:1',
  'article : archiver (Head of et plus)');
select tests.matrice($$update public.article set id_auteur = '00000000-0000-0000-0001-000000000002'$$,
  'membre=refus:42501 head_of=refus:42501 direction=refus:42501',
  'article : l''auteur ne se change pas');

-- ---------- Suppression ----------
select tests.matrice($$delete from public.article where slug = 'brouillon'$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:1 membre2=ok:0 head_of=ok:0 direction=ok:1',
  'article : supprimer le brouillon de Mia (elle-même ou la direction)');
select tests.matrice($$delete from public.article where slug = 'publie'$$,
  'visiteur=refus:42501 sans_acces=ok:0 membre=ok:0 head_of=ok:0 direction=ok:1',
  'article : supprimer un article publié (direction)');
update public.article set published_at = now() - interval '1 day' where slug = 'brouillon';
select tests.matrice($$delete from public.article where slug = 'brouillon'$$,
  'membre=ok:0 direction=ok:1',
  'article : un brouillon déjà publié une fois ne se supprime plus par son auteur');

-- ---------- Images de couverture (stockage « articles ») ----------
select tests.matrice($$select * from storage.objects where bucket_id = 'articles'$$,
  'visiteur=ok:0 sans_acces=ok:0 membre=ok:2 head_of=ok:2 direction=ok:2',
  'stockage articles : liste réservée à l''équipe');
select tests.matrice($$insert into storage.objects (bucket_id, name, owner_id) values ('articles', 'x/nouvelle.webp', auth.uid()::text)$$,
  'visiteur=refus:42501 sans_acces=refus:42501 membre=ok:1 head_of=ok:1 direction=ok:1',
  'stockage articles : envoi par un membre');
select tests.matrice($$update storage.objects set name = 'test/renommee.webp' where bucket_id = 'articles' and name = 'test/hana.webp'$$,
  'visiteur=ok:0 sans_acces=ok:0 membre=ok:0 head_of=ok:1 direction=ok:1',
  'stockage articles : remplacer l''image d''un autre (Head of et plus)');
select tests.matrice($$update storage.objects set name = 'test/renommee.webp' where bucket_id = 'articles' and name = 'test/mia.webp'$$,
  'membre=ok:1 membre2=ok:0',
  'stockage articles : remplacer sa propre image');
select tests.matrice($$delete from storage.objects where bucket_id = 'articles' and name = 'test/hana.webp'$$,
  'visiteur=ok:0 sans_acces=ok:0 membre=ok:0 head_of=ok:1 direction=ok:1',
  'stockage articles : supprimer l''image d''un autre (Head of et plus)');
select tests.matrice($$delete from storage.objects where bucket_id = 'articles' and name = 'test/mia.webp'$$,
  'membre=ok:1 membre2=ok:0',
  'stockage articles : supprimer sa propre image');

select * from finish();
rollback;
