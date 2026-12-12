# Organiser une sortie d'équipe

Café, plage, escape game : tout se passe dans l'espace équipe, rubrique **Sorties** (`/admin/sorties`). C'est la vie interne du Noyau. Rien n'apparaît sur le site, et rien n'est lié aux événements.

## Le principe

1. Quelqu'un **propose une idée**.
2. L'équipe Membership la **planifie** : elle devient une fiche, avec la date, le lieu, le coût…
3. Après la sortie, on **remplit le bilan**.
4. La prochaine fois, **Refaire cette sortie** reprend tout ce qui avait été organisé.

| Statut | Ce que ça veut dire |
|---|---|
| (idée) | Dans la boîte à idées, rien n'est organisé |
| Prévue | La fiche existe, la date est fixée ou à fixer |
| Faite | La sortie a eu lieu |
| Annulée | Elle n'a pas eu lieu. On peut la remettre à « prévue » ou la refaire |

## Proposer une idée (tout le Noyau)

**Sorties**, puis **+ Proposer une idée**. Un titre suffit ; la description et le coût estimé sont facultatifs. On modifie ou supprime ses propres idées tant qu'elles ne sont pas planifiées, jamais celles des autres.

## Organiser (équipe Membership et direction)

- **Planifier**, sous une idée, ou **+ Nouvelle sortie** pour partir de zéro. Seule l'activité est obligatoire : le reste se complète au fur et à mesure.
- **Archiver** range une idée sans l'effacer. Elle reste en bas de la boîte à idées, d'où on peut la ressortir.
- **Modifier la fiche** et **Annuler la sortie** se trouvent en haut de la fiche.

Deux rappels, les mêmes que sur la fiche papier :

- le coût s'annonce dès le premier message dans le groupe, avec le sondage ;
- le jour J, photo de groupe dès le début.

## Remplir le bilan

Le bouton **Remplir le bilan** apparaît le jour de la sortie. Présents, coût réel, ce qui a marché, ce qui a coincé, à refaire ou non, lien des photos : une seule réponse suffit pour enregistrer, et la sortie passe à **Faite**.

Deux jours après la date, si le bilan est toujours vide, **Bilan à faire** s'affiche dans la liste et sur l'accueil de ceux qui organisent.

## Refaire une sortie

Sur une sortie faite ou annulée, **Refaire cette sortie** crée une nouvelle fiche avec la même organisation. La date et le bilan sont vides, et le coût repris est le coût réel s'il est connu.

## Imprimer la fiche

**Imprimer** ouvre la fiche au format du modèle papier, sur une page A4. Dans la fenêtre d'impression, on peut aussi l'enregistrer en PDF. Les cases vides se remplissent au stylo.

## Qui peut faire quoi

| Action | Noyau | Équipe Membership | Direction |
|---|---|---|---|
| Voir les sorties et les idées, imprimer une fiche | oui | oui | oui |
| Proposer une idée, modifier ou supprimer **la sienne** | oui | oui | oui |
| Planifier, créer et modifier une fiche, remplir le bilan | | oui | oui |
| Annuler, marquer comme faite, refaire | | oui | oui |
| Archiver une idée, la ressortir | | oui | oui |
| Supprimer définitivement une fiche ou l'idée d'un autre | | | oui |

L'**équipe Membership**, ce sont les membres du Noyau dont le département est « Membres », et le Head of Membres. Le département se choisit à l'invitation, ou sur la fiche du membre dans la rubrique **Équipe**. Si personne n'y est encore, seule la direction organise.

## Comment c'est fait

Une seule table, `sortie`, de l'idée au bilan. Les droits sont vérifiés par la base, pas seulement par les boutons affichés. Détails dans [modele-de-donnees.md](modele-de-donnees.md).
