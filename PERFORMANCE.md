# Audit de performance — 4 décembre 2026

Ce document couvre les pages publiques et les principaux écrans de l'espace équipe : ce qui a été mesuré, ce qui ralentissait le site, ce qui a été corrigé (avec les mesures avant et après) et ce qui reste à décider.

## En bref

- **Le site était déjà léger** : de 320 à 690 Ko par page, aucun script tiers, polices hébergées avec le site, images servies au bon format. Sur une connexion 4G et un ordinateur, presque toutes les pages obtenaient plus de 95/100.
- **Deux pages posaient un vrai problème**, surtout en 3G lente :
  - **la page d'un événement** : la mise en page sautait à l'arrivée du contenu (CLS 0,54, le seuil « bon » est 0,1) et le contenu principal apparaissait en 5 à 8 secondes ;
  - **l'accueil** : la grande image de fond était découverte tard (contenu principal en 5,3 à 6,8 secondes en 3G).
- **Après correction**, en 3G lente sur un téléphone moyen : la page d'un événement passe de 51 à 97/100 (contenu principal en 2,1 s au lieu de 7,8 s, plus aucun saut) ; l'accueil de 75 à 82/100 (4,5 s au lieu de 6,8 s) ; les écrans de l'espace équipe de 75–81 à 82–93/100 (3,0 à 4,6 s au lieu de 4,7 à 5,1 s), et sur ordinateur le saut de mise en page de l'espace équipe (CLS 0,18) disparaît.
- **Poids** : 127 Ko de moins sur /rejoindre (une puce de liste de 141 Ko), 49 Ko de moins sur l'accueil en téléphone, environ 52 Ko de moins sur chaque écran de l'espace équipe en téléphone.

## Comment c'est mesuré

Lighthouse 13 (Chrome), catégorie Performance, trois profils :

| Profil | Réseau | Processeur | Pour qui |
|---|---|---|---|
| **3G lente** | 700 kbit/s, 300 ms d'aller-retour | téléphone moyen (×4 plus lent qu'un ordinateur) | forfait mobile lent en Algérie |
| **4G** | 1,6 Mbit/s, 150 ms (profil « mobile » standard de Lighthouse) | téléphone moyen (×4) | |
| **Ordinateur** | 10 Mbit/s, 40 ms | normal | |

Indicateurs (Core Web Vitals) : **LCP**, temps d'affichage du contenu principal (bon : moins de 2,5 s) ; **CLS**, sauts de mise en page (bon : moins de 0,1) ; **TBT**, temps pendant lequel la page ne répond pas (approximation de l'INP, bon : moins de 200 ms) ; **FCP**, premier affichage.

**Deux séries de mesures :**

1. **Le site en ligne** (site-supernova-peach.vercel.app, lecture seule) : l'état de départ réel.
2. **Avant / après en local, dans les mêmes conditions** : la branche `main` et cette branche, construites et servies (`next build`, `next start`) sur le même ordinateur, avec la même fausse base de données locale (un petit serveur qui imite Supabase : un événement, un article, une session de test pour l'espace équipe). **Aucune construction ni mesure n'a touché la base de production.** Les écrans de l'espace équipe ne peuvent être mesurés que de cette façon (ils demandent une connexion).

Les chiffres en local et en ligne ne se comparent pas entre eux (serveur différent, données différentes) : on compare toujours « avant » et « après » d'une même série. La fausse base n'a pas de photo : sur la page d'un événement en local, la couverture est remplacée par le visuel de Supernova (voir P2).

## Le site en ligne, avant correction

| Page | Score 3G / 4G / ordinateur | LCP 3G | LCP 4G | CLS téléphone / ordinateur | Poids (téléphone) |
|---|---|---|---|---|---|
| `/` | 77 / 98 / 100 | 5,3 s | 2,4 s | 0 / 0 | 685 Ko |
| `/rejoindre` | 98 / 100 / 100 | 1,9 s | 1,0 s | 0 / 0 | 464 Ko |
| `/evenements` | 98 / 100 / 100 | 1,9 s | 1,0 s | 0 / 0 | 595 Ko |
| `/evenements/green-quest-2026` | 57 / 78 / 86 | 5,0 s | 2,1 s | 0,541 / 0,274 | 652 Ko |
| `/articles` | 98 / 100 / 100 | 1,9 s | 1,0 s | 0 / 0 | 322 Ko |
| `/notre-histoire` | 98 / 100 / 100 | 1,9 s | 1,0 s | 0 / 0 | 323 Ko |
| `/vos-donnees` | 98 / 100 / 100 | 2,0 s | 1,0 s | 0 / 0 | 324 Ko |
| `/admin/connexion` | 97 / 100 / 100 | 1,9 s | 1,0 s | 0 / 0 | 409 Ko |

Les pages simples (articles, histoire, données, connexion) étaient déjà bonnes partout. JavaScript : environ 159 Ko compressés sur chaque page. Polices : 81 Ko. Aucun script venu d'un autre site.

## Problèmes trouvés et corrections

### P1 — Page d'un événement : la mise en page saute · corrigé

**Constat.** CLS 0,54 sur téléphone, 0,27 sur ordinateur (le seuil « bon » est 0,1). Le pied de page s'affiche d'abord en haut de l'écran, sous « Chargement de l'événement… », puis il est repoussé vers le bas quand l'événement arrive. Lighthouse compte ce déplacement comme un saut de toute la page.

**Cause.** La page ne connaissait l'adresse (le slug) qu'au moment de la visite : Next.js envoyait d'abord une page générique avec « Chargement… », puis le contenu dans la même réponse. Même quand l'événement était déjà en mémoire.

**Correction.** `generateStaticParams` sur `/evenements/[slug]` et `/articles/[slug]` : les événements et articles publiés sont préparés à la construction du site, la page arrive complète. Un événement publié après la construction est préparé à sa première visite, puis gardé en mémoire. En plus, l'attente « Chargement… » (première visite d'un nouvel événement) occupe tout l'écran : le pied de page ne remonte plus.

**Effet secondaire utile.** La page d'un événement est maintenant gardée par le réseau de Vercel (`s-maxage`), au lieu d'être recalculée à chaque visite.

### P2 — Page d'un événement : la couverture chargée sans priorité · corrigé

**Constat** (en ligne). La photo de couverture est le contenu principal de la page ; elle était préchargée, mais sans priorité haute.

**Correction.** `fetchPriority="high"` sur la couverture d'un événement et sur celle d'un article. (Non mesurable en local, faute de photo dans la fausse base ; l'effet attendu est de quelques centaines de millisecondes en 3G.)

### P3 — Accueil : la grande image découverte tard · corrigé

**Constat.** Le contenu principal de l'accueil est l'ouverture, avec la texture rouge en fond (116 Ko). C'était un fond CSS : le navigateur ne la découvrait qu'après avoir téléchargé et lu la feuille de style, puis la chargeait sans priorité. En 3G : 5,3 s en ligne avant affichage complet.

**Correction.**
- La texture devient une vraie image (`<picture>`) dans l'ouverture, avec priorité haute : le navigateur la demande dès les premières lignes de la page. Rendu identique (vérifié sur téléphone et ordinateur).
- Sur téléphone, une version de 800 px de large (56 Ko au lieu de 116 Ko), `public/marque/fond-texture-rouge-800.webp`, faite à partir de l'original `fond-texture-rouge.jpg`. Les deux autres fonds qui utilisent la texture (premier projet, appel final) prennent la même version, par la variable `--texture-rouge` (`globals.css`) : jamais les deux tailles à la fois.

**Piste écartée.** Un préchargement (`<link rel="preload">`) dans la page d'accueil : Next.js précharge l'accueil depuis le menu de chaque page, et le préchargement de l'image partait alors sur **toutes** les pages (56 Ko de trop partout). Vérifié, puis remplacé par l'image.

### P4 — /rejoindre : une puce de liste de 141 Ko · corrigé

**Constat.** Les puces de la liste des avantages affichaient `comete.png` (520 × 371 px, 141 Ko) en 18 × 12 px.

**Correction.** Une version réduite, `public/marque/comete-puce.webp` (54 × 39 px, 1,5 Ko, nette sur écran haute densité).

### P5 — Images de la charte revérifiées à chaque page · corrigé

**Constat.** Les fichiers de `public/marque/` (logo, textures, fonds de l'espace équipe) étaient servis avec `max-age=0, must-revalidate` : à chaque page, le navigateur redemande s'ils ont changé. En 3G, c'est un aller-retour de 300 ms par image.

**Correction** (`next.config.mjs`). Gardés un jour par le navigateur, puis revérifiés en arrière-plan pendant une semaine. Une image modifiée doit prendre un nouveau nom (règle déjà suivie par l'équipe) pour être vue tout de suite.

### P6 — Espace équipe : un fond d'écran de 66 à 89 Ko sur téléphone · corrigé

**Constat.** Sur les écrans de l'espace équipe, l'élément le plus grand est le fond (la planète, ou les rubans à la connexion) : 1672 px de large, 66 à 89 Ko, découvert seulement après la feuille de style. En 3G, le contenu principal s'affichait vers 5 s.

**Correction.** Sur téléphone et tablette, les mêmes fonds en 1200 px, plus compressés : 8 à 20 Ko (`public/marque/fond-*-1200.webp`, les originaux sont gardés pour l'ordinateur). Rendu comparé sur téléphone : identique à l'œil, le voile sombre ou clair recouvre l'image.

### P7 — Espace équipe : le contenu saute à l'arrivée du menu · corrigé

**Constat.** Une fois sur deux environ, la page sautait juste après le premier affichage : de 248 px vers la droite sur ordinateur (CLS 0,18), de 65 px vers le bas sur téléphone (CLS 0,05 à 0,13).

**Cause.** Le menu lit la session : il arrive un instant après le contenu, qui occupait d'abord toute la largeur. Le fond suivait le même mouvement.

**Correction** (`Espace.module.css`, `lib/preferences-equipe.js`). Toutes les pages de l'espace équipe ont le menu, sauf la connexion et le nouveau mot de passe : sa place (et le cadrage du fond) est réservée dès le premier affichage, en attendant qu'il arrive. Le petit script qui applique déjà le thème avant le premier affichage marque ces deux pages d'après l'adresse (`data-connexion`), pour qu'elles ne réservent rien. Vérifié avec plusieurs passages Lighthouse par page (3G et ordinateur) : plus aucun saut, sauf sur le tableau de bord (voir « Ce qui reste »).

Pistes écartées : afficher le menu sans nom en attendant (Next.js refuse de préparer à l'avance un composant qui lit l'adresse de la page) ; décider d'après le contenu de la page (pendant la lecture de la page, le fond bougeait encore).

## Mesures avant / après (local, mêmes conditions)

### Pages publiques — 3G lente, téléphone moyen

| Page | Score | LCP | CLS | FCP | Poids |
|---|---|---|---|---|---|
| `/` | 75 → **82** | 6,8 s → **4,5 s** | 0 | 2,2 s → **2,1 s** | 673 Ko → **624 Ko** |
| `/rejoindre` | 98 | 1,8 s | 0 | 1,8 s | 451 Ko → **324 Ko** |
| `/evenements` | 98 | 1,8 s | 0 | 1,8 s | 318 Ko → **329 Ko** |
| `/evenements/green-quest-2026` | 51 → **97** | 7,8 s → **2,1 s** | 0,541 → **0** | 2,4 s → **2,1 s** | 329 Ko |
| `/articles` | 97 | 2,1 s | 0 | 2,1 s | 313 Ko → **324 Ko** |
| `/articles/pourquoi-supernova` | 95 → **97** | 2,4 s → **2,1 s** | 0 | 2,4 s → **2,1 s** | 324 Ko → **323 Ko** |
| `/notre-histoire` | 98 | 1,8 s | 0 | 1,8 s | 309 Ko → **318 Ko** |
| `/vos-donnees` | 98 | 1,8 s | 0 | 1,8 s | 309 Ko → **319 Ko** |
| `/admin/connexion` | 97 | 2,1 s | 0 | 2,1 s | 341 Ko → **287 Ko** |

### Pages publiques — 4G, téléphone moyen

| Page | Score | LCP | CLS | FCP | Poids |
|---|---|---|---|---|---|
| `/` | 92 → **99** | 3,4 s → **2,2 s** | 0 | 1,1 s | 673 Ko → **624 Ko** |
| `/rejoindre` | 100 | 0,9 s | 0 | 0,9 s | 451 Ko → **324 Ko** |
| `/evenements` | 100 | 0,9 s | 0 | 0,9 s | 318 Ko → **329 Ko** |
| `/evenements/green-quest-2026` | 100 | 1,2 s → **1,1 s** | 0 | 1,2 s → **1,1 s** | 329 Ko |
| `/articles` | 100 | 1,1 s | 0 | 1,1 s | 313 Ko → **324 Ko** |
| `/articles/pourquoi-supernova` | 100 | 1,1 s → **0,9 s** | 0 | 1,1 s → **0,9 s** | 323 Ko |
| `/notre-histoire` | 100 | 0,9 s | 0 | 0,9 s | 309 Ko → **318 Ko** |
| `/vos-donnees` | 100 | 0,9 s | 0 | 0,9 s | 309 Ko → **319 Ko** |
| `/admin/connexion` | 100 | 0,9 s | 0 | 0,9 s | 341 Ko → **287 Ko** |

### Pages publiques — ordinateur

| Page | Score | LCP | CLS | FCP | Poids |
|---|---|---|---|---|---|
| `/` | 100 | 0,7 s | 0 | 0,3 s | 842 Ko → **851 Ko** |
| `/rejoindre` | 100 | 0,2 s | 0 | 0,2 s | 444 Ko → **316 Ko** |
| `/evenements` | 100 | 0,2 s | 0 | 0,2 s | 311 Ko → **321 Ko** |
| `/evenements/green-quest-2026` | 100 | 0,3 s → **0,2 s** | 0 | 0,3 s → **0,2 s** | 329 Ko |
| `/articles` | 100 | 0,2 s | 0 | 0,2 s | 313 Ko → **324 Ko** |
| `/articles/pourquoi-supernova` | 100 | 0,3 s → **0,2 s** | 0 | 0,3 s → **0,2 s** | 316 Ko |
| `/notre-histoire` | 100 | 0,2 s | 0 | 0,2 s | 309 Ko → **318 Ko** |
| `/vos-donnees` | 100 | 0,2 s | 0 | 0,2 s | 308 Ko → **317 Ko** |
| `/admin/connexion` | 100 | 0,3 s → **0,2 s** | 0 | 0,3 s → **0,2 s** | 341 Ko → **347 Ko** |

### Espace équipe (connecté) — 3G lente, téléphone moyen

| Page | Score | LCP | CLS | FCP | Poids |
|---|---|---|---|---|---|
| `/admin` | 75 → **82** | 5,1 s → **4,6 s** | 0,131 → **0,052** | 2,1 s | 339 Ko → **288 Ko** |
| `/admin/evenements` | 81 → **85** | 4,8 s → **4,1 s** | 0 | 2,1 s | 336 Ko → **284 Ko** |
| `/admin/contacts` | 79 → **93** | 5,1 s → **3,0 s** | 0 | 2,1 s | 338 Ko → **287 Ko** |
| `/admin/personnes` | 81 → **93** | 4,7 s → **3,0 s** | 0 | 2,1 s | 340 Ko → **288 Ko** |
| `/admin/articles` | 81 → **87** | 4,8 s → **3,8 s** | 0 | 2,1 s | 336 Ko → **284 Ko** |

### Espace équipe (connecté) — ordinateur

| Page | Score | LCP | CLS | FCP | Poids |
|---|---|---|---|---|---|
| `/admin` | 91 → **100** | 0,6 s → **0,5 s** | 0,184 → **0** | 0,3 s → **0,2 s** | 339 Ko → **344 Ko** |
| `/admin/evenements` | 91 → **100** | 0,6 s → **0,5 s** | 0,184 → **0** | 0,3 s → **0,2 s** | 336 Ko → **341 Ko** |
| `/admin/contacts` | 100 | 0,5 s | 0 | 0,2 s | 338 Ko → **343 Ko** |
| `/admin/personnes` | 91 → **100** | 0,6 s → **0,5 s** | 0,184 → **0** | 0,3 s | 340 Ko → **345 Ko** |
| `/admin/articles` | 100 | 0,5 s | 0 | 0,2 s | 336 Ko → **341 Ko** |

Les écrans de l'espace équipe sont calculés à chaque visite (ils dépendent de la session) : d'un passage à l'autre, leur LCP en 3G varie d'environ une demi-seconde, et le saut corrigé en P7 n'apparaissait qu'une fois sur deux environ. Les chiffres ci-dessus sont ceux d'un passage ; le saut a été vérifié sur plusieurs passages par page. Avec la fausse base, les listes sont presque vides : avec de vraies données, les écrans pèsent un peu plus, sans changer les conclusions.

Lecture des tableaux : « 75 → **82** » signifie 75 avant, 82 après ; une seule valeur signifie « inchangé ». Les pages publiques pèsent 9 à 11 Ko de plus : c'est le préchargement en arrière-plan des pages d'événement et d'article, désormais complètes (voir « Ce qui reste »).

## Ce qui reste, et pourquoi ce n'est pas corrigé

| Sujet | Constat | Pourquoi pas maintenant |
|---|---|---|
| JavaScript (≈ 155 Ko compressés par page) | C'est surtout React et Next.js eux-mêmes. Lighthouse signale 14 Ko de compatibilité pour d'anciens navigateurs et 27 Ko non utilisés au chargement dans le plus gros fichier. | Tient au cadre (Next.js), pas au code du site. Le temps de blocage reste bas (TBT < 70 ms partout, même en 3G). |
| Polices (≈ 81 Ko) | Sora et Inter, deux polices variables, préchargées, hébergées avec le site. | Poids raisonnable. Les réduire demanderait de fixer quelques graisses (choix de charte). |
| Animation d'entrée de l'accueil | Le titre, le texte et les boutons apparaissent en fondu (jusqu'à 270 ms de décalage) : l'affichage du contenu principal attend la fin de l'animation. | Choix de design. À retirer si l'équipe préfère gagner ces quelques centaines de millisecondes. |
| Feuilles de style bloquantes | 4 fichiers CSS (≈ 29 Ko) à télécharger avant le premier affichage. | L'option de Next.js qui les met dans la page (`inlineCss`) est expérimentale, et les visiteurs qui reviennent perdraient le cache. À réessayer quand elle sera stable. |
| Tableau de bord sur téléphone | Petit saut (CLS 0,05, sous le seuil de 0,1) : le bouton « Installer l'application » apparaît après le chargement, à côté du titre, et pousse les actions rapides. Déjà présent sur `main`. | Il dépend de ce que le navigateur permet (installation possible ou non) ; lui réserver une place vide gênerait les navigateurs où il n'apparaît jamais. |
| Préchargement des pages liées | Les pages publiques pèsent 9 à 11 Ko de plus au total : Next.js précharge en arrière-plan les pages liées (événement, article), qui arrivent maintenant complètes (P1). | Voulu : ce chargement a lieu après l'affichage, et l'ouverture d'un événement depuis la liste devient immédiate. |

## À décider ou vérifier par l'équipe

1. **Mesurer en ligne après la fusion** : la page d'un événement réel (avec sa photo) et l'accueil, en 3G. Les mêmes profils sont décrits plus haut ; PageSpeed Insights (pagespeed.web.dev) donne une mesure proche du profil « 4G ».
2. **Animation d'entrée de l'accueil** : la garder ou la raccourcir (voir tableau ci-dessus).
3. **Images des événements et articles** : elles passent par l'optimiseur d'images de Vercel (quota mensuel sur l'offre gratuite). Rien à faire tant que le quota n'est pas atteint.
