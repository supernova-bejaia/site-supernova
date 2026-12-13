# Supernova — site public

Site de Supernova, collectif étudiant indépendant basé à Béjaïa.

Il présente le collectif, publie ses articles et ses événements, et permet à tout étudiant de rejoindre l'**Orbite**, son réseau ouvert, ou de s'inscrire à un événement. C'est la première brique d'un écosystème plus large (espace équipe, application mobile) qui partagera la même base de données.

## Pages

| Adresse | Contenu |
|---|---|
| `/` | Accueil : le collectif, les deux parcours, les événements |
| `/notre-histoire` | Notre histoire (page en préparation) |
| `/rejoindre` | Présentation de l'Orbite et du Noyau, formulaire d'inscription à l'Orbite |
| `/evenements` | Événements : à la une, agenda, archives et galeries photos |
| `/evenements/[slug]` | Page d'un événement, avec son formulaire d'inscription |
| `/articles` | Liste des articles publiés |
| `/articles/[slug]` | Lecture d'un article |
| `/vos-donnees` | Informations collectées, usage, accès, suppression, contact |
| `/admin` | Espace équipe, réservé aux comptes autorisés (voir plus bas) |
| `/admin/connexion` | Connexion de l'équipe par email et mot de passe |
| `/admin/invitation` | Page ouverte depuis l'email d'invitation : un nouveau membre choisit son mot de passe et entre |
| `/admin/equipe` | Les membres du Noyau ; pour la direction, les invitations en attente |
| `/admin/equipe/inviter` | Inviter un membre (direction) |
| `/admin/equipe/[id]` | Fiche d'un membre : fonctions, département, coordonnées et accès (direction) |
| `/admin/sorties` | Sorties de l'équipe : à venir, boîte à idées, passées (interne, jamais public) |
| `/admin/sorties/idee` | Proposer une idée de sortie |
| `/admin/sorties/nouvelle` | Créer une fiche de sortie (équipe Membership et direction) |
| `/admin/sorties/[id]` | Fiche d'une sortie : avant, après, actions ; ou modification de sa propre idée |
| `/admin/sorties/[id]/modifier` | Planifier une idée, ou modifier l'organisation d'une sortie |
| `/admin/sorties/[id]/bilan` | Remplir le bilan d'une sortie |
| `/admin/sorties/[id]/imprimer` | Fiche au format du modèle papier, à imprimer ou enregistrer en PDF |
| `/admin/articles` | Tous les articles, brouillons compris |
| `/admin/articles/nouveau` | Écrire un article |
| `/admin/articles/[id]` | Modifier, publier, dépublier ou supprimer un article |
| `/admin/articles/[id]/apercu` | Aperçu d'un article, tel qu'il apparaîtra sur le site |
| `/admin/evenements` | Tous les événements, brouillons compris |
| `/admin/evenements/nouveau` | Créer un événement |
| `/admin/evenements/[id]` | Onglet « Informations » : publier, annuler, terminer ; modifier l'événement |
| `/admin/evenements/[id]/photos` | Onglet « Photos » : envoyer, valider, choisir la couverture |
| `/admin/evenements/[id]/inscrits` | Onglet « Inscrits » : chiffres, recherche, pointage le jour J, ajout d'un présent |
| `/admin/evenements/[id]/partenaires` | Onglet « Partenaires » : partenaires, sponsors, intervenants liés (interne) |
| `/admin/evenements/[id]/bilan` | Onglet « Bilan » : responsable (un membre du Noyau) et retour d'expérience |
| `/admin/qr-codes` | QR codes aux couleurs de Supernova, avec suivi utm facultatif (tout se passe dans le navigateur) |
| `/sitemap.xml`, `/robots.txt` | Plan du site et consignes pour les moteurs de recherche (générés) |

## Espace équipe (`/admin`)

L'outil des membres autorisés du Noyau : un tableau de bord des inscriptions à l'Orbite, **en lecture seule**, la rédaction des articles et la gestion des événements. Il n'apparaît pas dans le menu (un lien discret figure dans le pied de page) et n'est pas indexé par les moteurs de recherche.

Le tableau de bord affiche, pour la saison en cours :

- une vue d'ensemble : membres de l'Orbite, membres du Noyau, inscriptions des 7 et 30 derniers jours, abonnés à la newsletter ;
- les dernières inscriptions ;
- la répartition par établissement et par centre d'intérêt.

Fonctionnement :

- **Connexion** : par email et mot de passe, avec Supabase Auth. Le site ne propose aucune création de compte au public : la direction invite chaque membre depuis la rubrique Équipe.
- **Autorisation** : avoir un compte ne suffit pas. Les droits suivent les fonctions : la fonction `mon_niveau()` donne le niveau du compte (1 membre du Noyau, 2 Head of, 3 Président ou Chief Supervisor). Il faut au moins être membre du Noyau ; un compte connecté mais sans niveau est déconnecté.
- **Ce que permet chaque niveau** : un membre écrit des brouillons et modifie les siens ; un Head of modifie, publie et archive tous les articles ; la direction supprime définitivement et seule voit les téléphones et emails des inscrits. Les boutons affichés suivent ces droits, et la base les vérifie elle-même.
- **Contrôle côté serveur** : `src/proxy.js` rafraîchit la session sur les adresses `/admin`, et chaque page de l'espace vérifie la session et l'autorisation avant de lire la moindre donnée (`src/lib/acces-admin.js`). Les données sont filtrées par les règles RLS de la base, pas par l'interface.
- **Session** : stockée dans des cookies `HttpOnly`, inaccessibles au JavaScript de la page.

Donner l'accès à un membre se fait depuis la rubrique Équipe, bouton « Inviter un membre » (direction) : compte, fiche, adhésion au Noyau et département sont créés en une fois, et un email part. On y retire aussi un accès. Mode d'emploi et réglages : [docs/invitations.md](docs/invitations.md). Les fonctions (Head of…) se donnent ensuite depuis la fiche du membre.

## Carnet de contacts

Réservé aux membres du Noyau, dans l'espace équipe (`/admin/contacts`), et pensé d'abord pour le téléphone : ajouter une personne rencontrée prend moins d'une minute.

- **Ajouter** : nom, organisation et poste (ou « sans organisation »), lieu et date de la rencontre, visibilité. Le reste (téléphones, emails, pourquoi, conditions, notes, partenaire) est facultatif. Les organisations déjà saisies sont proposées, et un contact du même nom est signalé.
- **Visibilité** : *Équipe* (tout le monde voit tout), *Restreint* (tout le monde voit la fiche, les coordonnées restent au référent et aux membres qu'il autorise), *Privé* (le référent seul). La base applique ces règles elle-même.
- **Fiche** : boutons « Appeler » et « Écrire » ; sinon, « contact détenu par [référent] ».
- **Modifier** : le référent modifie tout ; un Head of ou la direction modifie un contact non privé, sans changer sa visibilité ni ses conditions.
- Aucune coordonnée dans les notes : la base refuse un email ou un numéro.

## Articles

Les articles s'écrivent depuis l'espace équipe et se lisent sur `/articles`.

- **Écriture** : titre, adresse (déduite du titre si elle est laissée vide), résumé, texte et image de couverture facultative. Un article est un **brouillon**, invisible du public, tant qu'il n'est pas **publié**. Il peut être dépublié, **archivé** (retiré du site, récupérable) ou supprimé.
- **Texte en Markdown** : intertitres, gras, italique, liens, listes, citations. Un aide-mémoire figure sous le champ de saisie. Le texte n'est jamais interprété comme du HTML, et les images dans le texte sont désactivées.
- **Image de couverture** : JPEG, PNG ou WebP, 2 Mo au plus, enregistrée dans le stockage Supabase `articles`. Elle est recadrée en 16/9 dans la liste et affichée entière sur la page de l'article.
- **Aperçu** : la page d'aperçu montre la dernière version enregistrée, avec la mise en page du site public.
- **Mise à jour du site** : les pages publiques gardent les articles en mémoire ; cette mémoire est vidée à chaque enregistrement, le site est donc à jour aussitôt.

Les inscriptions à l'Orbite restent en lecture seule. Comme pour le reste, c'est la base qui autorise ou refuse chaque opération.

## Événements

Les événements sont enregistrés dans Supabase et gérés depuis `/admin/evenements`. Mode d'emploi pas à pas : [docs/evenements.md](docs/evenements.md).

- **Un événement** : titre, résumé, début et fin (heure de Béjaïa), lieu, description, invités et intervenants, prix (vide = gratuit), inscription requise ou non, lien d'inscription externe facultatif, mise à la une.
- **Statuts** : *brouillon* (invisible), *publié*, *annulé* (reste visible avec la mention « Annulé », inscriptions fermées), *terminé* (passe dans les archives). Un événement passe aussi tout seul dans les archives le lendemain de sa date.
- **Photos** : envoyées une par une (JPEG, PNG ou WebP, 2 Mo au plus) avec une description obligatoire, dans le stockage Supabase `evenements`. Une photo n'est montrée au public qu'une fois **validée** ; la première devient la couverture, modifiable.
- **Inscription** : quand « inscription requise » est coché, la page de l'événement affiche un formulaire (prénom, nom, email, téléphone facultatif) jusqu'à la fin de l'événement. Une case, **décochée par défaut**, permet de rejoindre aussi l'Orbite. Une personne déjà connue (même email) est reprise telle quelle : sa fiche n'est jamais modifiée.
- **Pointage** : chaque inscription a un statut *inscrit*, *présent*, *absent* ou *désisté*, modifiable d'un geste sur téléphone. L'équipe peut ajouter une personne présente sans inscription préalable.
- **Responsable et bilan** : ce qui a marché, les difficultés, ce qui est à améliorer, les liens vers les ressources. Réservés à l'équipe, jamais affichés sur le site.
- **Mise à jour du site** : comme pour les articles, la mémoire des pages publiques est vidée à chaque modification.

## Référencement

- `/sitemap.xml` liste les pages du menu, les articles et les événements publiés ; `/robots.txt` ouvre tout le site sauf `/admin` et indique le plan du site.
- Chaque page a son titre, sa description et son adresse canonique. L'adresse du site est celle du domaine de production Vercel (variable `VERCEL_PROJECT_PRODUCTION_URL`, fournie automatiquement par Vercel) ; en local, `http://localhost:3000`.
- Données structurées (schema.org, JSON-LD) : **Organization** sur toutes les pages (dans le pied de page), **Event** sur la page d'un événement, **Article** sur la page d'un article. Vérifiables avec le [Schema Markup Validator](https://validator.schema.org/).

## Technologies

- [Next.js](https://nextjs.org) 16 (App Router) et React 19, en JavaScript.
- Styles en CSS Modules, sans bibliothèque de composants.
- [Supabase](https://supabase.com) : base de données PostgreSQL, connexion de l'équipe et stockage des images.
- [react-markdown](https://github.com/remarkjs/react-markdown) pour afficher le texte des articles (rendu sur le serveur).
- Hébergement sur [Vercel](https://vercel.com).

## Lancer le site en local

Prérequis : Node.js 20.9 ou plus récent, et npm.

1. Installer les dépendances :

   ```
   npm install
   ```

2. Créer le fichier `.env.local` à partir du modèle, puis y renseigner les valeurs (voir plus bas) :

   ```
   cp .env.example .env.local
   ```

3. Démarrer le serveur de développement :

   ```
   npm run dev
   ```

Le site est alors disponible sur http://localhost:3000.

Sous Windows PowerShell, si l'exécution de `npm` est bloquée, utiliser `npm.cmd` à la place de `npm`.

### Autres commandes

| Commande | Rôle |
|---|---|
| `npm run lint` | Vérifie le code avec ESLint |
| `npm run build` | Construit la version de production (Supabase doit être joignable : les pages publiques sont préparées à partir de la base) |
| `npm run start` | Sert la version de production construite |
| `npm run test:db` | Teste les droits de la base (tous les fichiers de `supabase/tests/`), sans Docker ni connexion à Supabase |

## Variables d'environnement

| Nom | Rôle |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Adresse du projet Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clé publique (« publishable ») du projet |
| `SUPABASE_SERVICE_ROLE_KEY` | **Clé secrète** du projet, pour les invitations seulement (facultative : sans elle, le reste du site fonctionne) |

Les valeurs se trouvent dans Supabase, sous *Project Settings > API*. Les deux premières sont publiques par nature : la sécurité repose sur les règles de la base de données, pas sur leur confidentialité.

La clé secrète, elle, donne tous les droits : jamais dans le dépôt, jamais de préfixe `NEXT_PUBLIC_`, jamais dans un message. Elle n'est lue que par `src/lib/supabase/administration.js`, sur le serveur, après vérification du niveau direction (voir [SECURITE.md](SECURITE.md)).

L'adresse publique du site (plan du site, données structurées) n'est pas une variable à définir : Vercel fournit `VERCEL_PROJECT_PRODUCTION_URL` automatiquement.

`.env.local` n'est jamais versionné. En production, les mêmes variables sont à définir dans les réglages du projet Vercel.

## Organisation du code

```
src/
  app/                 pages (un dossier par page, dont admin/)
  actions/             Server Actions : inscriptions, connexion de l'équipe, articles, événements
  components/
    layout/            présent sur toutes les pages : en-tête, menu, pied de page, logo
    rejoindre/         le formulaire d'inscription à l'Orbite
    evenements/        cartes, galeries et formulaire d'inscription d'un événement
    articles/          carte d'un article, page de lecture, rendu du Markdown
    admin/             tableau de bord, connexion, formulaires d'article et d'événement
    emblemes/          illustrations animées de l'Orbite et du Noyau
    mouvement/         apparition progressive des blocs au défilement
  services/            accès aux données, un fichier par domaine
  lib/                 outils : clients Supabase, accès à l'espace équipe, validation, dates,
                       données structurées, réglages
  proxy.js             rafraîchissement de la session sur /admin
supabase/migrations/   schéma de la base, en fichiers SQL versionnés
supabase/tests/        vérification locale des migrations (voir « Base de données »)
docs/                  documentation du projet
```

Le sens des dépendances est toujours : **page ou Server Action → service → lib**. Seuls les services parlent à Supabase.

Les listes du formulaire (établissements, niveaux d'études, filières) se modifient dans `src/lib/formulaire-orbite.js` ; l'adresse de contact, les réseaux et les pages du menu dans `src/lib/site.js`.

## Base de données

Le schéma est décrit dans [docs/modele-de-donnees.md](docs/modele-de-donnees.md) et défini par les fichiers de `supabase/migrations/`.

En résumé :

- cinq tables pour les inscriptions : `personne`, `saison`, `adhesion`, `centre_interet`, `interet_adhesion` ;
- une table `article`, et un espace de stockage `articles` pour les images de couverture ;
- cinq tables pour les événements : `evenement`, `photo_evenement`, `suivi_evenement` (responsable et bilan), `partenaire_evenement` (interne) et `inscription_evenement`, et un espace de stockage `evenements` pour les photos ;
- une table `acces_admin`, la liste des comptes autorisés à l'espace équipe, avec `invitation` (en attente) et `acces_retire`, toutes trois fermées à toute lecture directe ;
- la sécurité au niveau des lignes (RLS) est activée partout : un visiteur ne peut lire que la liste des centres d'intérêt, les articles publiés, les événements publiés et leurs photos validées ; seuls les comptes de l'équipe lisent les inscriptions, et leurs droits d'écriture dépendent de leur niveau ;
- les inscriptions passent uniquement par les fonctions `inscrire_orbite` et `inscrire_evenement` (et `ajouter_participant` pour l'équipe), l'autorisation par la fonction `mon_niveau`.

Toute évolution du schéma s'écrit dans un nouveau fichier de migration.

Chaque migration est testée avant d'être appliquée : elle est exécutée dans une transaction annulée, avec des comptes fictifs de chaque niveau, puis on vérifie que rien n'est resté dans la base.

### Tests des droits (`supabase/tests/`)

Pour chaque table et chaque fonction, les tests essaient toutes les opérations (lire, ajouter, modifier, supprimer, appeler) avec six comptes fictifs : visiteur non connecté, compte connecté sans accès, membre du Noyau, Head of, direction (Chief Supervisor) et propriétaire. Ils vérifient que la base permet exactement ce que décrit [docs/modele-de-donnees.md](docs/modele-de-donnees.md), rien de plus. Une nouvelle table ou une nouvelle fonction ouverte au site fait échouer `01_catalogue.test.sql` tant qu'elle n'a pas ses tests.

Deux façons de les lancer, sur une base locale uniquement (jamais sur le projet de production) :

- **Sans Docker** : `npm run test:db`. Une base PostgreSQL en mémoire (PGlite) reçoit une imitation minimale de Supabase (`scripts/tests-base/supabase-simule.sql` : rôles, `auth.uid()`, stockage), puis toutes les migrations du dépôt, puis les tests. `npm run test:db 07` ne lance que les fichiers dont le nom contient `07`.
- **Avec Docker et la CLI Supabase** : `supabase start`, puis `supabase test db` (pgTAP). Les mêmes fichiers servent aux deux.

Chaque fichier s'exécute dans une transaction annulée : rien ne reste dans la base.

Une migration délicate peut avoir son annulation dans `supabase/annulations/` (`<migration>_annuler.sql`, jamais appliquée automatiquement). `node scripts/tests-base/annulation.mjs` vérifie que chacune remet la base exactement dans l'état d'avant sa migration.

## Déploiement

Le site est déployé sur Vercel à partir de ce dépôt : chaque envoi sur la branche `main` met le site en ligne. Les variables d'environnement doivent être définies dans le projet Vercel pour que le site fonctionne.

Le code et la base doivent rester alignés : une migration s'applique à Supabase avant l'envoi du code qui en dépend.

## Documentation

- [docs/modele-de-donnees.md](docs/modele-de-donnees.md) — tables, fonctions, sécurité, décisions.
- [docs/invitations.md](docs/invitations.md) — inviter un membre du Noyau, retirer un accès, réglages à faire une fois.
- [docs/sorties.md](docs/sorties.md) — organiser une sortie d'équipe : boîte à idées, fiche, bilan, impression.
- [docs/evenements.md](docs/evenements.md) — gérer un événement depuis l'espace équipe : création, publication, photos, inscrits, bilan.
