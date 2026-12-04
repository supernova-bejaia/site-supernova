"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { obtenirAccesAdmin } from "@/lib/acces-admin";
import { validerRessource } from "@/lib/validation-ressource";
import {
  ajouterRessource as ajouterDansLaBase,
  modifierRessource as modifierDansLaBase,
  supprimerRessource as supprimerDansLaBase,
} from "@/services/ressources";

// Server Actions des ressources utiles (espace équipe). Chacune revérifie
// la session ; la base vérifie que le compte est celui d'un Head of ou de la direction.

const CHEMIN = "/admin/ressources";
const FORMAT_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Fait l'opération, puis recharge la page avec un message (?etat=…).
async function executer(operation) {
  let etat;
  try {
    const acces = await obtenirAccesAdmin();
    if (!acces) redirect("/admin/connexion");
    etat = await operation(acces.supabase);
  } catch (erreur) {
    if (erreur?.digest?.startsWith("NEXT_REDIRECT")) throw erreur;
    console.error("Ressources : opération en échec :", erreur.message);
    etat = "erreur";
  }

  revalidatePath(CHEMIN);
  redirect(`${CHEMIN}?etat=${etat}`);
}

export async function ajouterRessource(formData) {
  await executer(async (supabase) => {
    const { valide, valeurs } = validerRessource(formData);
    if (!valide) return "saisie";
    const resultat = await ajouterDansLaBase(supabase, valeurs);
    return resultat.refus ?? "ajoutee";
  });
}

export async function modifierRessource(formData) {
  await executer(async (supabase) => {
    const idRessource = String(formData.get("id_ressource") ?? "");
    const { valide, valeurs } = validerRessource(formData);
    if (!FORMAT_UUID.test(idRessource) || !valide) return "saisie";
    const resultat = await modifierDansLaBase(supabase, idRessource, valeurs);
    return resultat.refus ?? "modifiee";
  });
}

export async function supprimerRessource(formData) {
  await executer(async (supabase) => {
    const idRessource = String(formData.get("id_ressource") ?? "");
    if (!FORMAT_UUID.test(idRessource)) return "erreur";
    const resultat = await supprimerDansLaBase(supabase, idRessource);
    return resultat.refus ?? "supprimee";
  });
}