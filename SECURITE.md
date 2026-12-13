# Audit de sécurité — 4 décembre 2026

Ce document couvre le site public, l'espace équipe (`/admin`) et la base Supabase. Il donne ce qui a été vérifié, les problèmes trouvés avec leur gravité et ce qui a été corrigé.

Les vérifications de la base ont été faites **sur une base locale**. Les deux migrations de correction (`supabase/migrations/20261204140000_audit_securite.sql` et `20261205120000_ressources_direction.sql`) ont ensuite été essayées sur le projet de production dans une transaction annulée, puis **appliquées en production le 6 décembre 2026** : voir « Mise en ligne » à la fin.

## En bref

- **Aucun problème critique.** La RLS est activée sur toutes les tables, les colonnes sensibles sont fermées, chaque action et chaque page de l'espace équipe vérifie la session et le niveau, et aucun secret n'est dans le dépôt.
- **Un problème important, corrigé** : les formulaires publics permettaient d'inscrire des personnes en masse, sans limite, en appelant directement la base avec la clé publique du site.
- **Cinq problèmes mineurs, corrigés** : données piégées dans les formulaires, modification à l'aveugle d'un partenaire lié à un contact privé, suppression impossible d'un contact partenaire, politique de sécurité du contenu (CSP) incomplète, dépendances de développement vulnérables.

| Gravité | Signification |
|---|---|
| Critique | Un inconnu lit ou modifie des données protégées, ou prend le contrôle d'un compte. |
| Important | Un inconnu peut nuire au service ou aux données sans accès particulier (pollution, saturation), ou un membre dépasse nettement ses droits. |
| Mineur | Effet limité, demande un accès ou des conditions particulières, ou défense en profondeur. |

## 1. Les droits de la base, testés

Les tests sont dans `supabase/tests/` (comme annoncé dans le README). Pour **chaque table et chaque fonction**, ils essaient toutes les opérations (lire, ajouter, modifier, supprimer, appeler) avec six comptes fictifs :

| Compte | Ce qu'il représente |
|---|---|
| `visiteur` | personne non connectée (clé publique du site) |
| `sans_acces` | compte connecté, absent de `acces_admin` (niveau 0) |
| `membre` | membre du Noyau (niveau 1) |
| `head_of` | Head of (niveau 2) |
| `direction` | Chief Supervisor (niveau 3) |
| `proprietaire` | Président (niveau 4) |

Chaque résultat attendu reprend la règle écrite dans le README ou dans `docs/modele-de-donnees.md`. Les tests vérifient aussi que la base ne permet **rien de plus** : un visiteur ne peut lire que quatre tables, n'exécuter que trois fonctions, aucune table n'est sans RLS, aucune vue ne contourne la RLS, toute fonction `SECURITY DEFINER` fixe son `search_path`. Une nouvelle table ou une fonction ouverte au site fait échouer `01_catalogue.test.sql` tant qu'elle n'a pas ses tests.

| Fichier | Sujet | Tests |
|---|---|---|
| `01_catalogue.test.sql` | garde-fous généraux (RLS partout, droits des rôles, fonctions ouvertes) | 9 |
| `02_personnes.test.sql` | personnes, saisons, adhésions, centres d'intérêt, accès, coordonnées, « Mon compte » | 163 |
| `03_organisation.test.sql` | niveaux, départements, fonctions, occupations, **motifs de fin** | 144 |
| `04_articles.test.sql` | articles, stockage `articles` | 88 |
| `05_carnet.test.sql` | contacts **Équipe, Restreint et Privé**, coordonnées, accès partagés, transferts | 178 |
| `06_evenements.test.sql` | événements, photos, suivi, partenaires, inscriptions, **coordonnées des inscrits**, stockage `evenements` | 186 |
| `07_formulaires_publics.test.sql` | formulaires publics : abus, envois en masse, données piégées | 52 |
| `08_ressources.test.sql` | ressources utiles (arrivées sur `main` pendant l'audit) | 26 |
| `09_invitations.test.sql` | invitations, accès retirés et rendus (ajouté le 12 décembre 2026) | 86 |
| `10_sorties.test.sql` | sorties de l'équipe : idées, fiches, bilans, qui organise (ajouté le 12 décembre 2026) | 129 |
| **Total** | | **1061** |

**Lancer les tests** : `npm run test:db` (sans Docker : base PostgreSQL en mémoire, PGlite, avec une imitation minimale de Supabase), ou `supabase start` puis `supabase test db` (avec Docker). Les mêmes fichiers servent aux deux.

**Avant les corrections** : 11 échecs (`05` : 1, suppression d'un contact partenaire ; `06` : 4, partenaires modifiés à l'aveugle ; `07` : 4 sur les données piégées, et le 6e envoi d'une même adresse accepté, le reste du fichier ne pouvant pas tourner sans compteur). **Après** : 820 réussis, 0 en échec ; 846 après la fusion de `main` (tests des ressources utiles ajoutés).

Points d'attention demandés, vérifiés par les tests :

- **Contacts Privés et Restreints** : un contact privé n'est lu, modifié ou supprimé que par son référent ; un contact restreint, en plus, par les personnes à qui il est partagé. Leurs coordonnées suivent la même règle. La direction ne lit pas les contacts privés des autres (elle peut seulement les transférer quand un membre part).
- **Coordonnées des inscrits** : un visiteur ou un compte sans accès ne lit jamais une fiche, un email ou un téléphone. Les coordonnées des inscrits d'un événement ne sortent que par `coordonnees_inscrits`, pour la direction ou le responsable de l'événement.
- **Motifs de fin de fonction** : la colonne `motif_fin` n'est lisible par personne directement ; `motifs_fin` ne la donne qu'à la direction.
- **Formulaires publics** : voir le problème S1 et le fichier `07`.

## 2. Problèmes trouvés

### S1 — Inscriptions en masse par les formulaires publics · Important · corrigé

**Le problème.** `inscrire_orbite` et `inscrire_evenement` sont ouvertes à tous, comme il se doit. La clé publique et l'adresse Supabase sont visibles dans le code de chaque page. Rien ne limitait le nombre d'appels.

**Scénario.** Une personne mal intentionnée récupère la clé dans le navigateur et lance un script de quelques lignes : `supabase.rpc("inscrire_orbite", …)` avec des emails inventés, 50 fois par seconde. En une nuit, des centaines de milliers de fausses fiches remplissent `personne` et `adhesion`. Les listes de l'équipe deviennent inutilisables, la base gratuite (500 Mo) se remplit, et les vraies inscriptions s'y perdent. Même chose pour un événement : sa liste d'inscrits est noyée, et sa jauge éventuelle est atteinte par de faux inscrits.

**La correction** (migration `20261204140000_audit_securite.sql`) :
- 5 envois par heure au plus pour une même adresse email (par formulaire, et par événement) ;
- 300 inscriptions en 10 minutes au plus pour tout le site (bien au-delà d'un afflux normal, même à l'ouverture d'un événement très attendu) ;
- au-delà, la base répond `TROP_DE_DEMANDES` et le site affiche « Trop d'inscriptions envoyées en peu de temps. Réessayez dans une heure : si c'est déjà fait, votre inscription est bien enregistrée. » ;
- le compteur (`prive.tentative_inscription`) est dans un schéma fermé au site ; l'email n'y est gardé que sous forme d'empreinte sha256, et chaque ligne est effacée après une heure.

### S2 — Données piégées dans les formulaires publics · Mineur · corrigé

**Le problème.** Les noms, prénoms et études acceptaient les caractères de contrôle (saut de ligne, retour chariot, tabulation, caractères invisibles) et les caractères Unicode qui retournent le sens du texte.

**Scénario.** Quelqu'un s'inscrit avec le nom `‮lmth.erutcaf‬`. Dans l'espace équipe et dans un export CSV, le nom s'affiche à l'envers et trompe le lecteur (une technique connue pour déguiser un nom de fichier ou un lien). Un saut de ligne dans un nom casse un export ligne par ligne.

**La correction.** Les caractères de contrôle sont refusés ; les caractères invisibles de mise en forme sont retirés (`texte_propre`). Le HTML (`<script>…`) reste stocké tel quel, ce qui est sans danger : React échappe tout texte affiché, et le site n'insère jamais de HTML venu de la base (test dédié dans `07`).

### S3 — Partenaire lié à un contact privé modifié à l'aveugle · Mineur · corrigé

**Le problème.** Un Head of ou la direction, qui peut modifier un événement, pouvait modifier ou supprimer **tous** ses liens partenaires, y compris celui vers un contact privé d'un autre membre qu'il ne voit pas.

**Scénario.** Un Head of envoie `update partenaire_evenement set id_contact = null where id_evenement = …` : le lien vers le sponsor privé d'un collègue est effacé, sans qu'il l'ait jamais vu ; ou il le supprime. Le collègue perd la trace de son partenaire dans le bilan.

**La correction.** Modifier ou retirer un lien demande aussi de voir le contact lié (`peut_voir_contact`).

### S4 — Contact partenaire impossible à supprimer · Mineur (bogue) · corrigé

**Le problème.** Supprimer du carnet un contact lié comme partenaire, sans nom d'organisation, échouait (`23514` : la ligne du partenaire n'avait plus ni contact ni organisation).

**La correction.** Avant la suppression, le partenaire prend le nom « Contact retiré du carnet ». Le bilan de l'événement le garde.

### S5 — Politique de sécurité du contenu incomplète · Mineur · corrigé

**Le problème.** La CSP ne contenait que `frame-ancestors 'none'`. Rien ne limitait l'origine des scripts, des images ou l'envoi de formulaires.

**Scénario.** Si une faille d'injection apparaissait un jour (par exemple un composant qui insère du HTML), un script venu d'un autre site pourrait s'exécuter et envoyer les cookies ou les données de la page ailleurs.

**La correction** (`next.config.mjs`) : tout vient du site lui-même, sauf les images du stockage Supabase. Plugins, balise `<base>` et envoi de formulaires vers un autre site sont bloqués. Testée sur les pages publiques et la page de connexion (aucune ressource bloquée).

### S6 — Dépendances vulnérables · Mineur · corrigé

`npm audit` signalait 8 vulnérabilités (1 critique, 7 modérées), toutes dans les outils de développement (ESLint) : `cross-spawn` (injection de commande sous Windows) et `minimatch` (déni de service). Aucune dans le code envoyé aux visiteurs. Corrigé par `npm audit fix` : 0 vulnérabilité.

## 3. Vérifié, sans problème

| Point | Résultat |
|---|---|
| Actions serveur (`src/actions/*.js`) | Chaque action vérifie la session et le niveau avant tout (`verifierAccesAdmin`, `mon_niveau`), puis la base revérifie par la RLS. Les deux formulaires publics n'en ont pas besoin. |
| Pages `/admin` | Chaque page vérifie l'accès côté serveur, directement ou par `CadreEvenement` (pages d'un événement). Seules la connexion, le nouveau mot de passe (session de récupération) et l'invitation (lien reçu par email) sont ouvertes, par nature. `src/proxy.js` ne fait que rafraîchir la session : il n'est pas la barrière. |
| Markdown des articles | `react-markdown` sans `rehype-raw`, avec `skipHtml` : le HTML écrit dans un article n'est jamais interprété. Les images dans le texte sont retirées ; les liens `javascript:` sont neutralisés par la bibliothèque. Les données structurées (JSON-LD) échappent `<`. |
| Images envoyées | Type vérifié par les premiers octets du fichier (pas par l'extension), taille limitée, nom de fichier choisi par le serveur. |
| Secrets | Aucun dans le dépôt ni dans son historique : `.env*` est ignoré (sauf `.env.example`, vide), aucune clé `service_role` ou `sb_secret_` n'apparaît dans l'historique. L'adresse du projet et la clé publique (`publishable`) sont publiques par nature. Depuis le 12 décembre 2026, le serveur utilise aussi la clé secrète, pour les invitations : voir la section 4. |
| Cookies de session | `httpOnly`, `secure` en ligne, `sameSite=lax` (`src/lib/supabase/options-cookies.js`). |
| Redirections | L'adresse de retour après connexion n'accepte qu'un chemin interne (`/admin…`), jamais `//autre-site` ni une adresse complète (`src/lib/adresse-retour.js`). |
| En-têtes | `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS (`max-age=63072000; includeSubDomains; preload`, envoyé par Vercel), `X-Powered-By` retiré. |
| Fonctions `SECURITY DEFINER` | Toutes fixent `search_path`, toutes vérifient le niveau de l'appelant ; les fonctions internes et les déclencheurs sont fermés au site (test dans `01`). |

## 4. La clé secrète (`SUPABASE_SERVICE_ROLE_KEY`)

Ajoutée le 12 décembre 2026 avec les invitations (rubrique Équipe). Créer un compte, envoyer une invitation ou bloquer un compte n'est possible qu'avec cette clé. Elle **ignore toutes les règles de la base** : qui l'a peut tout lire et tout effacer.

| Précaution | Comment |
|---|---|
| Jamais dans le navigateur | Lue dans un seul fichier, `src/lib/supabase/administration.js`, protégé par le paquet `server-only` : l'importer dans un composant du navigateur fait échouer la construction du site. Le nom n'a pas le préfixe `NEXT_PUBLIC_`. |
| Après vérification du niveau | `creerClientAdministration(niveau)` refuse tout niveau inférieur à la direction, et les actions (`src/actions/invitations.js`) lisent ce niveau dans la base juste avant. |
| Comptes seulement | Elle ne sert qu'à Supabase Auth (créer, inviter, bloquer, débloquer). Les fiches, adhésions et accès passent par la session de la personne connectée et par des fonctions qui revérifient le niveau (`inviter_membre`, `retirer_acces`…). |
| Jamais dans le dépôt | `.env.example` ne contient que son nom, en commentaire. La vraie valeur n'est que dans les réglages Vercel, pour l'environnement *Production*. |

**En cas de doute** (clé copiée dans un message, une capture, un fichier partagé) : Supabase > Project Settings > API Keys, créer une nouvelle clé secrète, la mettre dans Vercel, redéployer, puis supprimer l'ancienne. Préférer une clé `sb_secret_…` à l'ancienne clé `service_role` : elle se remplace sans toucher au reste.

**Ce que les tests vérifient** (`09_invitations.test.sql`) : seule la direction invite, voit les invitations, retire ou rend un accès ; personne ne retire le sien ni celui du compte propriétaire ; une invitation n'écrase aucune fiche et ne crée aucun doublon ; les tables `invitation` et `acces_retire` sont fermées à tous.

## 5. Mise en ligne de l'audit

Faite le 6 décembre 2026, dans cet ordre :

1. **Vérifications préalables** : la dernière migration appliquée était bien `20261204073918_direction_modifier_fiche`, et les trois fonctions d'inscription en ligne étaient identiques à celles du dépôt. Rien de ce qui était en ligne n'a donc été écrasé.
2. **Essai sur le projet de production**, dans une transaction annulée à la fin : 6e envoi d'une même adresse refusé, caractères de contrôle refusés, caractères invisibles retirés, compteur et fonctions internes fermés au site, droits des deux formulaires inchangés. L'essai n'a rien laissé.
3. **Application** de `20261204140000_audit_securite`, puis de `20261205120000_ressources_direction` (les ressources utiles ne sont plus modifiables que par la direction), enregistrées sous ces numéros dans l'historique de Supabase. Les fonctions en ligne sont identiques, à l'octet près, à celles du dépôt, et les conseils de sécurité de Supabase n'ont relevé aucun problème lié à ces migrations.

La pull request avait été fusionnée avant : comme prévu, le code fonctionne avec ou sans la migration.

### Revenir en arrière

- **Le site** : sur Vercel, Deployments, déploiement précédent, « Instant Rollback ». L'ancien site fonctionne avec la migration appliquée (mêmes fonctions, mêmes paramètres) : inutile d'annuler la base. Seule différence : au-delà de 5 envois par heure pour une adresse, l'ancien site affiche un message d'erreur général au lieu de « réessayez plus tard ».
- **La base**, si la migration elle-même pose problème : coller `supabase/annulations/20261204140000_audit_securite_annuler.sql` dans l'éditeur SQL de Supabase. Il remet les fonctions, les droits, les règles et les déclencheurs exactement comme avant, et retire la migration de l'historique. Aucune donnée n'est perdue. `node scripts/tests-base/annulation.mjs` le vérifie (migration, puis annulation, puis comparaison avec l'état d'avant). Pour les ressources utiles : `supabase/annulations/20261205120000_ressources_direction_annuler.sql` (les Head of retrouvent le droit de les modifier).
