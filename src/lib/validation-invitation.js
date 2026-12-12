import { AUTRE, ETABLISSEMENTS, NIVEAUX_VALIDES } from "./formulaire-orbite";
import { FORMAT_EMAIL, FORMAT_TEL, FORMAT_UUID, texte } from "./validation";

// Validation du formulaire « Inviter un membre », sur le serveur. Mêmes
// listes et mêmes limites que l'inscription à l'Orbite ; seul le téléphone
// est facultatif. La base revérifie tout (fonction inviter_membre).
//
// Renvoie { valeurs, erreurs } : « erreurs » est vide si tout est correct.
export function validerInvitation(formData) {
  const erreurs = {};

  const email = texte(formData, "email").toLowerCase();
  if (!email) erreurs.email = "Indiquez l'adresse email.";
  else if (email.length > 254 || !FORMAT_EMAIL.test(email))
    erreurs.email = "Cette adresse email ne semble pas valide.";

  const prenom = texte(formData, "prenom");
  if (!prenom) erreurs.prenom = "Indiquez le prénom.";
  else if (prenom.length > 100) erreurs.prenom = "Ce prénom est trop long.";

  const nom = texte(formData, "nom");
  if (!nom) erreurs.nom = "Indiquez le nom.";
  else if (nom.length > 100) erreurs.nom = "Ce nom est trop long.";

  const tel = texte(formData, "tel");
  if (tel && !FORMAT_TEL.test(tel))
    erreurs.tel = "Ce numéro ne semble pas valide (chiffres, espaces et + uniquement).";

  const idDepartement = texte(formData, "departement");
  if (!FORMAT_UUID.test(idDepartement)) erreurs.departement = "Choisissez un département.";

  let etablissement = texte(formData, "etablissement");
  if (!ETABLISSEMENTS.includes(etablissement)) {
    erreurs.etablissement = "Choisissez l'établissement.";
  } else if (etablissement === AUTRE) {
    etablissement = texte(formData, "etablissement_autre");
    if (!etablissement) erreurs.etablissement_autre = "Précisez l'établissement.";
    else if (etablissement.length > 150) erreurs.etablissement_autre = "Ce nom d'établissement est trop long.";
  }

  const filiere = texte(formData, "filiere");
  if (!filiere) erreurs.filiere = "Indiquez la filière.";
  else if (filiere.length > 150) erreurs.filiere = "Ce nom de filière est trop long.";

  const annee = texte(formData, "annee");
  if (!NIVEAUX_VALIDES.includes(annee)) erreurs.annee = "Choisissez l'année d'études.";

  return { valeurs: { email, prenom, nom, tel, idDepartement, etablissement, filiere, annee }, erreurs };
}
