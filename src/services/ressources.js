// Service « ressources utiles » de l'espace équipe.
//
// Les liens sont dans la base, pas dans le code (le dépôt est public).
// Toute l'équipe les lit ; seule la direction les modifie. C'est la base
// qui le vérifie (règles RLS, migration ressources_utiles).

// Codes d'erreur de Postgres.
const CONTRAINTE_NON_RESPECTEE = "23514";
const ACCES_REFUSE = "42501";

// Traduit une erreur de la base en refus connu, ou la relance.
function refus(error) {
  if (error?.code === CONTRAINTE_NON_RESPECTEE) return { refus: "saisie" };
  if (error?.code === ACCES_REFUSE) return { refus: "droits" };
  if (error) throw new Error(error.message);
  return null;
}

// Tous les liens, par ordre alphabétique.
export async function listerRessources(supabase) {
  const { data, error } = await supabase
    .from("ressource")
    .select("id_ressource, titre, url, categorie, description")
    .order("titre");

  if (error) throw new Error(error.message);
  return data ?? [];
}

// Ajoute un lien. Renvoie {} ou { refus: "saisie" | "droits" }.
export async function ajouterRessource(supabase, valeurs) {
  const { error } = await supabase.from("ressource").insert(valeurs);
  return refus(error) ?? {};
}

// Modifie un lien. Renvoie {} ou { refus: "saisie" | "droits" }.
export async function modifierRessource(supabase, idRessource, valeurs) {
  const { data, error } = await supabase
    .from("ressource")
    .update(valeurs)
    .eq("id_ressource", idRessource)
    .select("id_ressource");

  // Aucune ligne modifiée : lien disparu, ou compte sans le droit.
  return refus(error) ?? (data?.length ? {} : { refus: "droits" });
}

// Supprime un lien. Renvoie {} ou { refus: "droits" }.
export async function supprimerRessource(supabase, idRessource) {
  const { data, error } = await supabase
    .from("ressource")
    .delete()
    .eq("id_ressource", idRessource)
    .select("id_ressource");

  return refus(error) ?? (data?.length ? {} : { refus: "droits" });
}