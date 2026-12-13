"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { obtenirAccesAdmin, verifierAccesAdmin } from "@/lib/acces-admin";
import { FORMAT_UUID } from "@/lib/validation";
import { validerApres, validerAvant, validerIdee } from "@/lib/validation-sortie";
import { creerSortie, modifierSortie, refaireSortie, supprimerSortie } from "@/services/sorties";

// Server Actions des sorties de l'équipe.
// Chacune revérifie l'accès avant d'agir : une action peut être appelée
// directement, sans passer par la page. Les droits (qui organise, à qui est
// une idée) sont vérifiés par la base à chaque écriture.

const MESSAGE_SESSION = "Votre session a expiré. Reconnectez-vous, puis réessayez.";
const MESSAGE_PANNE = "L'enregistrement a échoué. Réessayez dans un instant : votre saisie est conservée.";
const MESSAGE_CHAMPS = "Certains champs sont à corriger.";
const MESSAGE_ABSENTE = "Cette sortie n'existe plus.";
const MESSAGE_REFUS = {
  droits: "Vos droits ne permettent pas cette action, ou cette sortie n'existe plus.",
  saisie: "Certaines informations ne sont pas acceptées. Vérifiez votre saisie.",
};

const echec = (message, erreurs = {}) => ({ ok: false, message, erreurs });

// Enregistrement d'un formulaire : accès, validation, écriture.
// État renvoyé : { ok: true, id } ou { ok: false, message, erreurs }.
async function enregistrer(formData, valider, ecrire) {
  try {
    const acces = await obtenirAccesAdmin();
    if (!acces) return echec(MESSAGE_SESSION);

    const id = String(formData.get("id") ?? "");
    if (id && !FORMAT_UUID.test(id)) return echec(MESSAGE_ABSENTE);

    const { valeurs, erreurs } = valider(formData);
    if (Object.keys(erreurs).length > 0) return echec(MESSAGE_CHAMPS, erreurs);

    const resultat = await ecrire(acces.supabase, id, valeurs);
    if (resultat.refus) return echec(resultat.message ?? MESSAGE_REFUS[resultat.refus]);

    revalidatePath("/admin", "layout");
    return { ok: true, id: resultat.id };
  } catch (erreur) {
    console.error("Enregistrement d'une sortie en échec :", erreur.message);
    return echec(MESSAGE_PANNE);
  }
}

// Boîte à idées : proposer, ou modifier sa propre idée.
export async function enregistrerIdee(etatPrecedent, formData) {
  return enregistrer(formData, validerIdee, (supabase, id, valeurs) =>
    id ? modifierSortie(supabase, id, valeurs) : creerSortie(supabase, { ...valeurs, statut: "IDEE" })
  );
}

// Partie « Avant » : nouvelle fiche, fiche modifiée, ou idée planifiée (le
// formulaire envoie alors « planifier », et l'idée devient une fiche).
export async function enregistrerAvant(etatPrecedent, formData) {
  return enregistrer(formData, validerAvant, (supabase, id, valeurs) => {
    if (!id) return creerSortie(supabase, { ...valeurs, statut: "PREVUE" });
    const planifier = formData.get("planifier") === "oui";
    return modifierSortie(supabase, id, planifier ? { ...valeurs, statut: "PREVUE" } : valeurs);
  });
}

// Partie « Après » : remplir le bilan marque la sortie comme faite.
export async function enregistrerApres(etatPrecedent, formData) {
  return enregistrer(formData, validerApres, (supabase, id, valeurs) =>
    id ? modifierSortie(supabase, id, { ...valeurs, statut: "FAITE" }) : { refus: "droits" }
  );
}

// Actions en un bouton : statut, archivage. « operation » vient du bouton.
const OPERATIONS = {
  faite: { valeurs: () => ({ statut: "FAITE" }) },
  annuler: { valeurs: () => ({ statut: "ANNULEE" }) },
  prevue: { valeurs: () => ({ statut: "PREVUE" }) },
  archiver: { valeurs: () => ({ archivee_le: new Date().toISOString() }), versListe: true },
  ressortir: { valeurs: () => ({ archivee_le: null }), versListe: true },
};

export async function agirSurSortie(formData) {
  const { supabase } = await verifierAccesAdmin();

  const id = String(formData.get("id") ?? "");
  const nom = String(formData.get("operation") ?? "");
  if (!FORMAT_UUID.test(id) || !Object.hasOwn(OPERATIONS, nom)) redirect("/admin/sorties");
  const operation = OPERATIONS[nom];

  let etat = nom;
  try {
    const resultat = await modifierSortie(supabase, id, operation.valeurs());
    if (resultat.refus) etat = resultat.refus;
    else revalidatePath("/admin", "layout");
  } catch (erreur) {
    console.error("Changement d'une sortie en échec :", erreur.message);
    etat = "echec";
  }
  redirect(`/admin/sorties${operation.versListe ? "" : `/${id}`}?etat=${etat}`);
}

// « Refaire cette sortie » : ouvre la nouvelle fiche, prête à compléter.
export async function refaire(formData) {
  const { supabase } = await verifierAccesAdmin();

  const id = String(formData.get("id") ?? "");
  if (!FORMAT_UUID.test(id)) redirect("/admin/sorties");

  let adresse = `/admin/sorties/${id}?etat=echec`;
  try {
    const resultat = await refaireSortie(supabase, id);
    if (resultat.refus) adresse = `/admin/sorties/${id}?etat=${resultat.refus}`;
    else {
      revalidatePath("/admin", "layout");
      adresse = `/admin/sorties/${resultat.id}/modifier?etat=refaite`;
    }
  } catch (erreur) {
    console.error("Reprise d'une sortie en échec :", erreur.message);
  }
  redirect(adresse);
}

// Suppression définitive : son auteur pour une idée, la direction pour tout.
export async function supprimer(formData) {
  const { supabase } = await verifierAccesAdmin();

  const id = String(formData.get("id") ?? "");
  if (!FORMAT_UUID.test(id)) redirect("/admin/sorties");

  let etat = "supprimee";
  try {
    const resultat = await supprimerSortie(supabase, id);
    if (resultat.refus) etat = resultat.refus;
    else revalidatePath("/admin", "layout");
  } catch (erreur) {
    console.error("Suppression d'une sortie en échec :", erreur.message);
    etat = "echec";
  }
  redirect(`/admin/sorties?etat=${etat}`);
}
