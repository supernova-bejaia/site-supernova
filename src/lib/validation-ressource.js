// Règles d'un lien des ressources utiles, partagées par la page et les
// actions. La base applique les mêmes (migration ressources_utiles).

export const CATEGORIES = {
  DOCUMENTS: "Drive et documents",
  RESEAUX: "Site et réseaux",
  AUTRE: "Autres liens",
};

// Lit et vérifie un lien envoyé par le formulaire.
// Renvoie { valide, valeurs }.
export function validerRessource(formData) {
  const titre = String(formData.get("titre") ?? "").trim();
  const url = String(formData.get("url") ?? "").trim();
  const categorie = String(formData.get("categorie") ?? "");
  const description = String(formData.get("description") ?? "").trim();

  // https seulement : ni « javascript: », ni lien non chiffré.
  let adresseValide = false;
  try {
    adresseValide = new URL(url).protocol === "https:" && !/\s/.test(url);
  } catch {
    adresseValide = false;
  }

  const valide =
    titre.length >= 1 &&
    titre.length <= 100 &&
    url.length <= 2000 &&
    adresseValide &&
    Object.hasOwn(CATEGORIES, categorie) &&
    description.length <= 300;

  return {
    valide,
    valeurs: { titre, url, categorie, description: description || null },
  };
}