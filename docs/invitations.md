# Inviter un membre du Noyau

Tout se passe dans l'espace équipe, rubrique **Équipe** (`/admin/equipe`). Réservé au Président, au Chief Supervisor et au compte propriétaire. Plus besoin d'ouvrir Supabase.

## Inviter

1. **Équipe**, puis **+ Inviter un membre**.
2. Remplir : email, prénom, nom, téléphone (facultatif), département, établissement, filière, année d'études.
3. **Envoyer l'invitation**.

La personne reçoit un email. Elle touche **Choisir mon mot de passe**, en choisit un, et arrive directement dans l'espace équipe. Les fois suivantes, elle se connecte avec son email et ce mot de passe.

| Cas | Ce qui se passe |
|---|---|
| La personne est inconnue | Sa fiche est créée |
| Elle est déjà connue (Orbite, événement) | Sa fiche est reprise : seules les cases vides sont remplies, rien n'est écrasé |
| Elle était dans l'Orbite cette saison | Son adhésion devient Noyau |
| Elle a déjà un compte | Rien n'est créé, un message l'explique |

## Suivre les invitations

Tant qu'une personne invitée n'a pas choisi son mot de passe, elle apparaît en haut de la page **Équipe**, dans **Invitations en attente**. Le lien de l'email ne marche qu'une fois et pendant une durée limitée (une heure, sauf réglage différent dans Supabase) : **Renvoyer l'invitation** en envoie un nouveau.

## Retirer un accès

Sur la fiche du membre, section **Accès à l'espace équipe** : **Retirer l'accès**, puis confirmer.

- La personne ne peut plus se connecter, tout de suite.
- Sa fiche, son adhésion et tout ce qu'elle a créé restent.
- **Rendre l'accès**, au même endroit, annule ce retrait. Elle garde son mot de passe.
- Impossible sur soi-même et sur le compte propriétaire.
- Si la personne a une fonction en cours (Head of…), il faut d'abord la lui retirer ou nommer quelqu'un d'autre.

## Réglages, une seule fois

À faire avant la première invitation en ligne.

1. **Vercel** > projet du site > Settings > Environment Variables : ajouter `SUPABASE_SERVICE_ROLE_KEY`, pour *Production* seulement, avec la clé secrète de Supabase (Project Settings > API Keys). Puis redéployer le site. Tant qu'elle manque, tout le reste marche, et le formulaire d'invitation l'explique.
2. **Supabase** > Authentication > URL Configuration > Redirect URLs : ajouter `https://site-supernova-peach.vercel.app/admin/invitation`. L'adresse `/admin/reset-password` doit y être aussi : elle sert quand on renvoie une invitation déjà ouverte.
3. **Supabase** > Authentication > Emails > *Invite user* :
   - objet : `Votre accès à l'espace équipe Supernova` ;
   - contenu : celui de [`supabase/templates/invitation.html`](../supabase/templates/invitation.html), à copier en entier.

Si le modèle d'email n'est pas changé, l'invitation marche quand même, avec le texte anglais de Supabase. Le modèle du dépôt évite aussi un piège : certains logiciels de messagerie ouvrent les liens à l'avance, ce qui use le lien par défaut avant que la personne ne clique.

Si le site change d'adresse (nom de domaine), mettre à jour le point 2.

## Comment c'est fait

`inviter_membre()` fait tout dans la base en une seule opération : personne, adhésion, département, accès. Si une étape échoue, rien n'est enregistré et le compte de connexion tout juste créé est supprimé. Détails dans [modele-de-donnees.md](modele-de-donnees.md), clé secrète dans [SECURITE.md](../SECURITE.md).
