import { aujourdhui } from "@/lib/dates";
import { bilanAFaire } from "@/lib/sorties";

// Service « sorties » de l'espace équipe (la vie de l'équipe).
//
// Toute l'équipe lit et propose des idées ; l'équipe Membership et la
// direction organisent. C'est la base qui le vérifie (règles RLS et
// fonction gere_sorties(), migration « sorties »).

const COLONNES =
  "id_sortie, statut, titre, description, cout_estime, date_sortie, heure_rdv, heure_fin, lieu, " +
  "reservation, cout_personne, compris, trajet_aller, trajet_retour, plan_b, id_referent, presents, " +
  "cout_reel, a_marche, a_coince, a_refaire, a_refaire_precision, lien_photos, cree_par, archivee_le, created_at";

// Codes d'erreur de Postgres et de la migration.
const ACCES_REFUSE = "42501";
const CONTRAINTE_NON_RESPECTEE = "23514";
const REFUS_METIER = "P0001";

function verifier({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

// Traduit une erreur de la base en refus connu, ou la relance. Les messages
// P0001 sont écrits en français dans la migration, pour être affichés.
function refus(error) {
  if (error?.code === ACCES_REFUSE) return { refus: "droits" };
  if (error?.code === CONTRAINTE_NON_RESPECTEE) return { refus: "saisie" };
  if (error?.code === REFUS_METIER) return { refus: "regle", message: error.message };
  if (error) throw new Error(error.message);
  return null;
}

// Qui est connecté : organise-t-il les sorties, et quelle est sa fiche ?
export async function lireOrganisateur(supabase) {
  const [organise, moi] = await Promise.all([
    supabase.rpc("gere_sorties").then(verifier),
    supabase.rpc("ma_personne").then(verifier),
  ]);
  return { organise: organise === true, moi };
}

// Noms des auteurs et des référents, même partis : Map id → « Prénom Nom ».
async function lireNoms(supabase) {
  const personnes = verifier(await supabase.rpc("noms_sorties"));
  return new Map((personnes ?? []).map((p) => [p.id_personne, `${p.prenom} ${p.nom}`]));
}

const avecNoms = (sortie, noms) => ({
  ...sortie,
  auteur: noms.get(sortie.cree_par) ?? null,
  referent: noms.get(sortie.id_referent) ?? null,
});

// Toutes les sorties, rangées comme sur la page : à venir (la plus proche
// d'abord, puis les dates à fixer), idées, idées archivées, passées.
export async function listerSorties(supabase, maintenant = new Date()) {
  const [lignes, noms] = await Promise.all([
    supabase.from("sortie").select(COLONNES).order("created_at", { ascending: false }).then(verifier),
    lireNoms(supabase),
  ]);
  const jour = aujourdhui(maintenant);
  const sorties = (lignes ?? []).map((sortie) => ({
    ...avecNoms(sortie, noms),
    bilanAFaire: bilanAFaire(sortie, jour),
  }));

  const fiches = sorties.filter((sortie) => sortie.statut !== "IDEE");
  const estAVenir = (sortie) =>
    sortie.statut === "PREVUE" && (!sortie.date_sortie || sortie.date_sortie >= jour);
  const parDate = (a, b) => (a.date_sortie ?? "9999").localeCompare(b.date_sortie ?? "9999");

  return {
    aVenir: fiches.filter(estAVenir).sort(parDate),
    passees: fiches
      .filter((sortie) => !estAVenir(sortie))
      .sort((a, b) => (b.date_sortie ?? "").localeCompare(a.date_sortie ?? "")),
    idees: sorties.filter((sortie) => sortie.statut === "IDEE" && !sortie.archivee_le),
    archivees: sorties.filter((sortie) => sortie.statut === "IDEE" && sortie.archivee_le),
  };
}

// Une sortie, ou null si elle n'existe pas (ou plus).
export async function lireSortie(supabase, idSortie) {
  const [sortie, noms] = await Promise.all([
    supabase.from("sortie").select(COLONNES).eq("id_sortie", idSortie).maybeSingle().then(verifier),
    lireNoms(supabase),
  ]);
  return sortie && avecNoms(sortie, noms);
}

// Les bilans qui manquent, pour l'accueil de l'espace équipe : seulement à
// ceux qui peuvent les remplir.
export async function listerBilansAFaire(supabase, maintenant = new Date()) {
  const jour = aujourdhui(maintenant);
  const lignes = verifier(
    await supabase
      .from("sortie")
      .select(COLONNES)
      .in("statut", ["PREVUE", "FAITE"])
      .lt("date_sortie", jour)
      .order("date_sortie")
  );
  const manquants = (lignes ?? []).filter((sortie) => bilanAFaire(sortie, jour));
  if (manquants.length === 0) return [];
  return (await lireOrganisateur(supabase)).organise ? manquants : [];
}

// Crée une idée ou une fiche. Renvoie { id } ou { refus, message }.
export async function creerSortie(supabase, valeurs) {
  const { data, error } = await supabase.from("sortie").insert(valeurs).select("id_sortie");
  return refus(error) ?? { id: data[0].id_sortie };
}

// Modifie une idée ou une fiche. Renvoie { id } ou { refus, message }.
export async function modifierSortie(supabase, idSortie, valeurs) {
  const { data, error } = await supabase
    .from("sortie")
    .update(valeurs)
    .eq("id_sortie", idSortie)
    .select("id_sortie");
  // Aucune ligne modifiée : sortie disparue, ou compte sans le droit.
  return refus(error) ?? (data?.length ? { id: idSortie } : { refus: "droits" });
}

// Supprime définitivement. Renvoie {} ou { refus }.
export async function supprimerSortie(supabase, idSortie) {
  const { data, error } = await supabase.from("sortie").delete().eq("id_sortie", idSortie).select("id_sortie");
  return refus(error) ?? (data?.length ? {} : { refus: "droits" });
}

// Nouvelle fiche prévue à partir d'une sortie passée. Renvoie { id } ou { refus, message }.
export async function refaireSortie(supabase, idSortie) {
  const { data, error } = await supabase.rpc("refaire_sortie", { p_sortie: idSortie });
  return refus(error) ?? { id: data };
}
