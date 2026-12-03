// Mise en forme du profil du compte connecté (voir services/profil.js).
// Sans dépendance au serveur : utilisable dans les composants du navigateur.

// « Head of » + « Tech » → « Head of Tech » ; « Président » reste tel quel.
export function libelleFonction(fonction) {
  return fonction.departement ? `${fonction.libelle} ${fonction.departement}` : fonction.libelle;
}

// Titre principal de la personne : sa fonction la plus haute, sinon
// « Membre du Noyau ». Le compte propriétaire est signalé comme tel.
export function titrePrincipal(profil) {
  if (!profil) return "";
  const [premiere] = profil.fonctions ?? [];
  if (premiere) return libelleFonction(premiere);
  if (profil.proprietaire) return "Compte propriétaire";
  return "Membre du Noyau";
}
