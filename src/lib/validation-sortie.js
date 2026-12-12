import { A_REFAIRE } from "./sorties";
import { FORMAT_UUID, texte } from "./validation";

// Validation des formulaires de la rubrique « Sorties », côté serveur. Les
// mêmes limites existent dans la base (migration « sorties ») : le site
// donne des messages clairs, la base sert de dernier rempart.

const MONTANT_MAX = 1_000_000;
const PRESENTS_MAX = 1000;
const FORMAT_DATE = /^20\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const FORMAT_HEURE = /^([01]\d|2[0-3]):[0-5]\d$/;

// Texte facultatif : null si vide, erreur si trop long.
function facultatif(formData, nom, max, erreurs) {
  const valeur = texte(formData, nom);
  if (valeur.length > max) erreurs[nom] = `Ce texte est trop long (${max} caractères au plus).`;
  return valeur || null;
}

// Nombre entier facultatif : "1 500 DA" → 1500.
function entier(formData, nom, max, erreurs, message) {
  const valeur = texte(formData, nom).replace(/\s/g, "").replace(/da$/i, "");
  if (!valeur) return null;
  const nombre = /^\d{1,9}$/.test(valeur) ? Number(valeur) : NaN;
  if (!(nombre <= max)) {
    erreurs[nom] = message;
    return null;
  }
  return nombre;
}

const MESSAGE_MONTANT = "Indiquez un montant en dinars, en chiffres, par exemple 800.";

function titre(formData, erreurs, message) {
  const valeur = texte(formData, "titre");
  if (!valeur) erreurs.titre = message;
  else if (valeur.length > 120) erreurs.titre = "Ce titre est trop long (120 caractères au plus).";
  return valeur;
}

// Boîte à idées : trois champs, dont un seul obligatoire.
export function validerIdee(formData) {
  const erreurs = {};
  const valeurs = {
    titre: titre(formData, erreurs, "Donnez un titre à votre idée."),
    description: facultatif(formData, "description", 1000, erreurs),
    cout_estime: entier(formData, "cout_estime", MONTANT_MAX, erreurs, MESSAGE_MONTANT),
  };
  return { valeurs, erreurs };
}

// Partie « Avant » de la fiche. Seule l'activité est obligatoire : on
// complète au fur et à mesure.
export function validerAvant(formData) {
  const erreurs = {};

  const date = texte(formData, "date_sortie");
  if (date && (!FORMAT_DATE.test(date) || Number.isNaN(Date.parse(date)))) {
    erreurs.date_sortie = "Cette date ne semble pas valide.";
  }
  for (const nom of ["heure_rdv", "heure_fin"]) {
    const heure = texte(formData, nom);
    if (heure && !FORMAT_HEURE.test(heure)) erreurs[nom] = "Cette heure ne semble pas valide.";
  }

  const reservation = texte(formData, "reservation");
  const referent = texte(formData, "id_referent");
  if (referent && !FORMAT_UUID.test(referent)) erreurs.id_referent = "Choisissez une personne dans la liste.";

  const valeurs = {
    titre: titre(formData, erreurs, "Indiquez l'activité."),
    date_sortie: date || null,
    heure_rdv: texte(formData, "heure_rdv") || null,
    heure_fin: texte(formData, "heure_fin") || null,
    lieu: facultatif(formData, "lieu", 200, erreurs),
    reservation: reservation === "oui" ? true : reservation === "non" ? false : null,
    cout_personne: entier(formData, "cout_personne", MONTANT_MAX, erreurs, MESSAGE_MONTANT),
    compris: facultatif(formData, "compris", 300, erreurs),
    trajet_aller: facultatif(formData, "trajet_aller", 300, erreurs),
    trajet_retour: facultatif(formData, "trajet_retour", 300, erreurs),
    plan_b: facultatif(formData, "plan_b", 300, erreurs),
    id_referent: referent || null,
  };
  return { valeurs, erreurs };
}

// Partie « Après » : le bilan. Au moins une réponse.
export function validerApres(formData) {
  const erreurs = {};
  const choix = texte(formData, "a_refaire");
  const aRefaire = Object.hasOwn(A_REFAIRE, choix) ? choix : null;

  const valeurs = {
    presents: entier(formData, "presents", PRESENTS_MAX, erreurs, "Indiquez un nombre de personnes, par exemple 12."),
    cout_reel: entier(formData, "cout_reel", MONTANT_MAX, erreurs, MESSAGE_MONTANT),
    a_marche: facultatif(formData, "a_marche", 1000, erreurs),
    a_coince: facultatif(formData, "a_coince", 1000, erreurs),
    a_refaire: aRefaire,
    // La précision n'a de sens qu'avec « Oui, mais… ».
    a_refaire_precision: aRefaire === "OUI_MAIS" ? facultatif(formData, "a_refaire_precision", 200, erreurs) : null,
    lien_photos: texte(formData, "lien_photos") || null,
  };

  if (valeurs.lien_photos && (valeurs.lien_photos.length > 2000 || !/^https:\/\/\S+$/i.test(valeurs.lien_photos))) {
    erreurs.lien_photos = "Collez un lien complet, qui commence par https://";
  }
  if (Object.keys(erreurs).length === 0 && Object.values(valeurs).every((valeur) => valeur === null)) {
    erreurs.presents = "Remplissez au moins une réponse.";
  }
  return { valeurs, erreurs };
}
