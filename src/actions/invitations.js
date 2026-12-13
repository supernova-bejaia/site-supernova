"use server";

import { revalidatePath } from "next/cache";
import { obtenirAccesAdmin } from "@/lib/acces-admin";
import { NIVEAUX } from "@/lib/droits";
import { administrationDisponible, creerClientAdministration } from "@/lib/supabase/administration";
import { FORMAT_UUID } from "@/lib/validation";
import { validerInvitation } from "@/lib/validation-invitation";
import {
  inviterMembre as inviterDansLaBase,
  rendreAcces as rendreDansLaBase,
  renvoyerInvitation as renvoyerEmail,
  retirerAcces as retirerDansLaBase,
} from "@/services/invitations";

// Server Actions des invitations et des accès : réservées à la direction
// (Président, Chief Supervisor, compte propriétaire). La clé secrète n'est
// utilisée qu'après la vérification du niveau, et la base revérifie encore.

const MESSAGE_SESSION = "Votre session a expiré. Reconnectez-vous, puis réessayez.";
const MESSAGE_DROITS = "Seuls le Président et le Chief Supervisor peuvent faire cette opération.";
const MESSAGE_CLE =
  "Les invitations ne sont pas encore activées : il manque la clé SUPABASE_SERVICE_ROLE_KEY dans les réglages du site (Vercel).";
const MESSAGE_PANNE = "L'opération a échoué. Réessayez dans un instant.";

// Vérifie l'accès, exécute l'opération avec les deux clients, rafraîchit les
// pages de l'équipe. Renvoie { ok: true, … } ou { message, erreurs? }.
async function executer(operation, journal) {
  let resultat;
  try {
    const acces = await obtenirAccesAdmin();
    if (!acces) return { message: MESSAGE_SESSION };
    if (acces.niveau < NIVEAUX.DIRECTION) return { message: MESSAGE_DROITS };
    if (!administrationDisponible()) return { message: MESSAGE_CLE };

    resultat = await operation({
      supabase: acces.supabase,
      administration: creerClientAdministration(acces.niveau),
    });
  } catch (erreur) {
    console.error(`${journal} en échec :`, erreur.message);
    return { message: MESSAGE_PANNE };
  }
  if (resultat.refus) return { message: resultat.refus, erreurs: resultat.erreurs };

  revalidatePath("/admin", "layout");
  return { message: "", ...resultat };
}

const uuid = (valeur) => (FORMAT_UUID.test(String(valeur ?? "")) ? String(valeur) : null);

// Invite un membre : compte, fiche, adhésion au Noyau, département et email.
// État : { ok, prenom, email, emailEnvoye } ou { message, erreurs? }.
export async function inviterMembre(etatPrecedent, formData) {
  const { valeurs, erreurs } = validerInvitation(formData);
  if (Object.keys(erreurs).length > 0) return { message: "Certains champs sont à corriger.", erreurs };

  const resultat = await executer((clients) => inviterDansLaBase(clients, valeurs), "Invitation d'un membre");
  return resultat.ok ? { ...resultat, prenom: valeurs.prenom, email: valeurs.email } : resultat;
}

export async function renvoyerInvitation(etatPrecedent, formData) {
  const id = uuid(formData.get("id_personne"));
  if (!id) return { message: MESSAGE_PANNE };
  return executer((clients) => renvoyerEmail(clients, id), "Renvoi d'une invitation");
}

export async function retirerAcces(etatPrecedent, formData) {
  const id = uuid(formData.get("id_personne"));
  if (!id) return { message: MESSAGE_PANNE };
  return executer((clients) => retirerDansLaBase(clients, id), "Retrait d'un accès");
}

export async function rendreAcces(etatPrecedent, formData) {
  const id = uuid(formData.get("id_personne"));
  if (!id) return { message: MESSAGE_PANNE };
  return executer((clients) => rendreDansLaBase(clients, id), "Retour d'un accès");
}
