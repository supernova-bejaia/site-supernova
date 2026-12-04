"use server";

import { revalidatePath } from "next/cache";
import { obtenirAccesAdmin } from "@/lib/acces-admin";
import { NIVEAUX } from "@/lib/droits";
import {
  affecterDepartement,
  lireCoordonnees,
  modifierCoordonnees,
  nommer,
  terminerFonction,
} from "@/services/equipe";

// Server Actions de la rubrique Équipe : réservées à la direction
// (Président, Chief Supervisor). Chacune revérifie l'accès ; la base
// revérifie encore (droits, jamais sur soi-même, motif obligatoire…).

const FORMAT_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MESSAGE_SESSION = "Votre session a expiré. Reconnectez-vous, puis réessayez.";
const MESSAGE_DROITS = "Seuls le Président et le Chief Supervisor peuvent faire cette opération.";
const MESSAGE_PANNE = "L'opération a échoué. Réessayez dans un instant.";

const uuid = (valeur) => {
  const texte = String(valeur ?? "");
  return FORMAT_UUID.test(texte) ? texte : null;
};

// Accès de la direction, ou un message d'erreur.
async function accesDirection() {
  const acces = await obtenirAccesAdmin();
  if (!acces) return { message: MESSAGE_SESSION };
  if (acces.niveau < NIVEAUX.DIRECTION) return { message: MESSAGE_DROITS };
  return { acces };
}

// Exécute une opération, puis rafraîchit les pages de l'équipe.
async function executer(operation, journal) {
  try {
    const { acces, message } = await accesDirection();
    if (!acces) return { message };
    const r = await operation(acces.supabase);
    if (r.refus) return { message: r.refus };
  } catch (erreur) {
    console.error(`${journal} en échec :`, erreur.message);
    return { message: MESSAGE_PANNE };
  }
  revalidatePath("/admin/equipe", "layout");
  return { ok: true, message: "" };
}

// Email et téléphone d'un membre (affichés à la demande).
export async function afficherCoordonnees(idPersonne) {
  const id = uuid(idPersonne);
  if (!id) return { message: MESSAGE_PANNE };
  try {
    const { acces, message } = await accesDirection();
    if (!acces) return { message };
    const r = await lireCoordonnees(acces.supabase, id);
    if (r.refus) return { message: r.refus };
    return { ok: true, coordonnees: r.coordonnees };
  } catch (erreur) {
    console.error("Lecture des coordonnées d'un membre en échec :", erreur.message);
    return { message: MESSAGE_PANNE };
  }
}

// Change l'email et le téléphone d'une fiche. Renvoie les coordonnées
// enregistrées (relues), pour mettre l'affichage à jour.
export async function modifierCoordonneesPersonne(etatPrecedent, formData) {
  const id = uuid(formData.get("id_personne"));
  const email = String(formData.get("email") ?? "").trim();
  const tel = String(formData.get("tel") ?? "").trim();
  if (!id) return { message: MESSAGE_PANNE };
  if (!email) return { message: "L'email est obligatoire." };
  if (email.length > 254 || tel.length > 30) return { message: "Une des coordonnées est trop longue." };

  try {
    const { acces, message } = await accesDirection();
    if (!acces) return { message };
    const r = await modifierCoordonnees(acces.supabase, id, email, tel);
    if (r.refus) return { message: r.refus };
    const lues = await lireCoordonnees(acces.supabase, id);
    if (lues.refus) return { message: lues.refus };
    return { ok: true, coordonnees: lues.coordonnees };
  } catch (erreur) {
    console.error("Modification des coordonnées en échec :", erreur.message);
    return { message: MESSAGE_PANNE };
  }
}

// Attribue une fonction à un membre. Le titulaire actuel de cette fonction
// (pour Head of : de ce département), s'il y en a un, termine la sienne :
// passation. Head of : direction ; Président et Chief Supervisor : compte
// propriétaire seulement (la base le vérifie).
const FORMAT_CODE = /^[A-Z_]{2,40}$/;

export async function nommerResponsable(etatPrecedent, formData) {
  const idPersonne = uuid(formData.get("id_personne"));
  const code = String(formData.get("code_fonction") ?? "");
  const parDepartement = formData.get("par_departement") === "oui";
  const idDepartement = uuid(formData.get("id_departement"));
  if (!idPersonne || !FORMAT_CODE.test(code)) return { message: "Choisissez une fonction." };
  if (parDepartement && !idDepartement) return { message: "Choisissez un département." };
  return executer(
    (supabase) => nommer(supabase, idPersonne, code, parDepartement ? idDepartement : null),
    "Nomination"
  );
}

// Retire une fonction en cours, avec un motif obligatoire.
export async function retirerFonction(etatPrecedent, formData) {
  const idOccupation = uuid(formData.get("id_occupation"));
  const motif = String(formData.get("motif") ?? "").trim();
  if (!idOccupation) return { message: MESSAGE_PANNE };
  if (!motif) return { message: "Le motif est obligatoire : la personne en sera informée." };
  if (motif.length > 300) return { message: "Le motif ne doit pas dépasser 300 caractères." };
  return executer((supabase) => terminerFonction(supabase, idOccupation, motif), "Retrait d'une fonction");
}

// Change le département d'un membre (ou le retire : « aucun »).
export async function changerDepartement(etatPrecedent, formData) {
  const idAdhesion = uuid(formData.get("id_adhesion"));
  const brut = String(formData.get("id_departement") ?? "");
  const idDepartement = brut === "" ? null : uuid(brut);
  if (!idAdhesion || (brut !== "" && !idDepartement)) return { message: MESSAGE_PANNE };
  return executer(
    (supabase) => affecterDepartement(supabase, idAdhesion, idDepartement),
    "Changement de département"
  );
}
