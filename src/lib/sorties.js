// Sorties de l'équipe : libellés et petites règles d'affichage.
// Aucun lien avec les événements (lib/evenements.js) : une sortie est
// interne à l'équipe, jamais publique.

export const STATUTS_SORTIE = {
  IDEE: "Idée",
  PREVUE: "Prévue",
  FAITE: "Faite",
  ANNULEE: "Annulée",
};

// Couleur et icône des étiquettes : celles des articles et des événements
// (Articles.module.css). « Prévue » garde l'étiquette neutre.
export const TONS_SORTIE = { FAITE: "PUBLIE", ANNULEE: "ANNULE" };
export const TON_BILAN = "BROUILLON";

export const A_REFAIRE = {
  OUI: "Oui",
  NON: "Non",
  OUI_MAIS: "Oui, mais…",
};

export const RAPPEL_COUT = "Le coût s'annonce dès le premier message dans le groupe, avec le sondage.";
export const RAPPEL_PHOTO = "Le jour J, photo de groupe dès le début.";

// Un bilan manque deux jours après la date de la sortie.
const JOURS_AVANT_RELANCE = 2;

const CHAMPS_BILAN = ["presents", "cout_reel", "a_marche", "a_coince", "a_refaire", "lien_photos"];

const enJours = (date) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;

export const bilanVide = (sortie) => CHAMPS_BILAN.every((champ) => sortie[champ] === null);

// aujourdhui : "AAAA-MM-JJ", à Béjaïa (lib/dates.js).
export function bilanAFaire(sortie, aujourdhui) {
  return (
    (sortie.statut === "PREVUE" || sortie.statut === "FAITE") &&
    Boolean(sortie.date_sortie) &&
    enJours(aujourdhui) - enJours(sortie.date_sortie) >= JOURS_AVANT_RELANCE &&
    bilanVide(sortie)
  );
}

// 1500 → "1 500 DA" ; 0 → "Gratuit" ; null → null.
export function dinars(montant) {
  if (montant === null || montant === undefined) return null;
  return montant === 0 ? "Gratuit" : `${montant.toLocaleString("fr-FR")} DA`;
}
