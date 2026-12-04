"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { obtenirAccesAdmin } from "@/lib/acces-admin";
import { validerContact } from "@/lib/validation-contact";
import {
  ajouterContact as ajouterDansLaBase,
  lireContact,
  modifierContact as modifierDansLaBase,
  accorderAcces,
  retirerAcces,
  supprimerContact as supprimerDansLaBase,
} from "@/services/contacts";

// Server Actions du carnet de contacts (espace équipe). Chacune revérifie
// l'accès : une action peut être appelée directement, sans passer par la page.

const MESSAGE_SESSION = "Votre session a expiré. Reconnectez-vous, puis réessayez : votre saisie est conservée.";
const MESSAGE_PANNE = "L'enregistrement a échoué. Réessayez dans un instant : votre saisie est conservée.";
const MESSAGE_ERREURS = "Certains champs sont à corriger.";
const MESSAGE_DROITS =
  "Votre compte ne peut pas ajouter de contact : il doit être celui d'un membre du Noyau, relié à sa fiche.";
const MESSAGE_COORDONNEES =
  "Un numéro ou un email a été repéré dans les notes ou les conditions : mettez-le dans « Téléphones » ou « Emails ».";

const FORMAT_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const echec = (message, erreurs = {}) => ({ ok: false, message, erreurs });

// Ajoute un contact, accorde les accès cochés (Restreint), puis ouvre sa fiche.
export async function ajouterContact(etatPrecedent, formData) {
  let id;
  let supabase;
  let visibilite;
  try {
    const acces = await obtenirAccesAdmin();
    if (!acces) return echec(MESSAGE_SESSION);
    supabase = acces.supabase;

    const { valeurs, erreurs } = validerContact(formData);
    if (Object.keys(erreurs).length > 0) return echec(MESSAGE_ERREURS, erreurs);

    const resultat = await ajouterDansLaBase(supabase, valeurs);
    if (resultat.refus === "coordonnees") return echec(MESSAGE_COORDONNEES);
    if (resultat.refus === "sans_coordonnee") {
      return echec(MESSAGE_ERREURS, { telephone: "Indiquez au moins un téléphone ou un email." });
    }
    if (resultat.refus === "droits") return echec(MESSAGE_DROITS);
    id = resultat.id;
    visibilite = valeurs.visibilite;
  } catch (erreur) {
    console.error("Ajout d'un contact en échec :", erreur.message);
    return echec(MESSAGE_PANNE);
  }

  // Le contact existe déjà : un accès raté ne doit pas le faire recréer.
  // On le signale simplement sur sa fiche.
  let etat = "ajoute";
  if (visibilite === "RESTREINT") {
    const tousAccordes = await accorderAccesCoches(supabase, id, formData);
    if (!tousAccordes) etat = "ajoute-acces-erreur";
  }

  // Hors du try : redirect() fonctionne en levant une exception.
  revalidatePath("/admin/contacts");
  redirect(`/admin/contacts/${id}?etat=${etat}`);
}

// Modifie un contact, puis rouvre sa fiche.
//
// Le référent modifie tout. Un Head of ou la direction modifie la fiche
// d'un contact Équipe ou Restreint, mais ni sa visibilité ni ses
// conditions (on reprend les valeurs actuelles), et ses coordonnées
// seulement pour un contact Équipe. La base applique les mêmes règles.
export async function modifierContact(etatPrecedent, formData) {
  const idContact = String(formData.get("id") ?? "");
  try {
    const acces = await obtenirAccesAdmin();
    if (!acces) return echec(MESSAGE_SESSION);
    if (!FORMAT_UUID.test(idContact)) return echec("Ce contact n'existe plus.");

    const contact = await lireContact(acces.supabase, idContact);
    if (!contact) return echec("Ce contact n'existe plus, ou vous n'y avez plus accès.");
    if (!contact.peutModifier) {
      return echec("Seul le référent de ce contact (ou un Head of, sauf contact privé) peut le modifier.");
    }

    const { valeurs, erreurs } = validerContact(formData, { modification: true });

    // Ce que seul le référent décide : on garde les valeurs actuelles.
    if (!contact.estReferent) {
      valeurs.visibilite = contact.visibilite;
      valeurs.conditions = contact.conditions ?? "";
      delete erreurs.visibilite;
      delete erreurs.conditions;
    }
    if (!contact.peutModifierCoordonnees) {
      delete erreurs.telephone;
      delete erreurs.email;
    }

    if (Object.keys(erreurs).length > 0) return echec(MESSAGE_ERREURS, erreurs);

    const resultat = await modifierDansLaBase(acces.supabase, idContact, valeurs, {
      modifierCoordonnees: contact.peutModifierCoordonnees,
    });
    if (resultat.refus === "coordonnees") return echec(MESSAGE_COORDONNEES);
    if (resultat.refus === "droits") {
      return echec("La base a refusé cette modification : vos droits sur ce contact ont peut-être changé.");
    }
  } catch (erreur) {
    console.error("Modification d'un contact en échec :", erreur.message);
    return echec(MESSAGE_PANNE);
  }

  revalidatePath("/admin/contacts");
  redirect(`/admin/contacts/${idContact}?etat=modifie`);
}

// Gestion des accès d'un contact Restreint (référent seulement).
async function changerAcces(formData, operation, etatReussi) {
  const idContact = String(formData.get("id_contact") ?? "");
  const idMembre = String(formData.get("id_membre") ?? "");
  let etat = etatReussi;

  try {
    const acces = await obtenirAccesAdmin();
    if (!acces) redirect("/admin/connexion");
    if (!FORMAT_UUID.test(idContact) || !FORMAT_UUID.test(idMembre)) {
      etat = "acces-erreur";
    } else {
      const contact = await lireContact(acces.supabase, idContact);
      if (!contact || !contact.estReferent || contact.visibilite !== "RESTREINT") {
        etat = "acces-erreur";
      } else {
        const resultat = await operation(acces.supabase, idContact, idMembre);
        if (resultat.refus) etat = "acces-erreur";
      }
    }
  } catch (erreur) {
    if (erreur?.digest?.startsWith("NEXT_REDIRECT")) throw erreur;
    console.error("Changement d'accès en échec :", erreur.message);
    etat = "acces-erreur";
  }

  revalidatePath(`/admin/contacts/${idContact}`);
  redirect(`/admin/contacts/${idContact}?etat=${etat}`);
}

export async function accorderAccesContact(formData) {
  await changerAcces(formData, accorderAcces, "acces-ajoute");
}

export async function retirerAccesContact(formData) {
  await changerAcces(formData, retirerAcces, "acces-retire");
}

// Supprime un contact (référent seulement), puis revient à la liste.
// En cas de refus, on reste sur la fiche avec un message.
export async function supprimerContact(formData) {
  const idContact = String(formData.get("id_contact") ?? "");
  let etat = "suppression-erreur";

  try {
    const acces = await obtenirAccesAdmin();
    if (!acces) redirect("/admin/connexion");
    if (FORMAT_UUID.test(idContact)) {
      // Le bouton n'est proposé qu'au référent : on le revérifie ici.
      const contact = await lireContact(acces.supabase, idContact);
      if (contact?.estReferent) {
        const resultat = await supprimerDansLaBase(acces.supabase, idContact);
        if (!resultat.refus) etat = "supprime";
        else if (resultat.refus === "partenaire") etat = "suppression-partenaire";
      }
    }
  } catch (erreur) {
    if (erreur?.digest?.startsWith("NEXT_REDIRECT")) throw erreur;
    console.error("Suppression d'un contact en échec :", erreur.message);
  }

  revalidatePath("/admin/contacts");
  if (etat === "supprime" || !FORMAT_UUID.test(idContact)) redirect(`/admin/contacts?etat=${etat}`);
  redirect(`/admin/contacts/${idContact}?etat=${etat}`);
}

// Accorde l'accès aux membres cochés dans le formulaire d'ajout.
// Renvoie true si tout est passé (ou si personne n'était coché).
async function accorderAccesCoches(supabase, idContact, formData) {
  const idsMembres = [...new Set(formData.getAll("acces_membre").map(String))]
    .filter((idMembre) => FORMAT_UUID.test(idMembre))
    .slice(0, 50);
  if (idsMembres.length === 0) return true;

  try {
    const resultats = await Promise.all(
      idsMembres.map((idMembre) => accorderAcces(supabase, idContact, idMembre))
    );
    return resultats.every((resultat) => !resultat.refus || resultat.refus === "deja");
  } catch (erreur) {
    console.error("Accès à l'ajout en échec :", erreur.message);
    return false;
  }
}
