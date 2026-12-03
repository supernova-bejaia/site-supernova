"use server";

import { revalidatePath } from "next/cache";
import { creerClientSession } from "@/lib/supabase/session";
import { obtenirAccesAdmin } from "@/lib/acces-admin";
import { modifierMonProfil } from "@/services/profil";

// Server Actions de la page « Mon compte » : modifier ses informations, et
// changer son mot de passe en étant connecté. (Mot de passe oublié : voir
// actions/reinitialisation.js.)

const LONGUEUR_MINIMALE = 8;
const MESSAGE_PANNE = "Impossible pour le moment. Réessayez dans un instant.";

// Vérifie le mot de passe actuel, enregistre le nouveau, puis ferme les
// sessions ouvertes sur les autres appareils (celle-ci reste ouverte).
// État renvoyé au formulaire : { ok: true, message } ou { message }.
export async function modifierMonMotDePasse(etatPrecedent, formData) {
  const actuel = String(formData.get("mot_de_passe_actuel") ?? "");
  const nouveau = String(formData.get("mot_de_passe") ?? "");
  const confirmation = String(formData.get("confirmation") ?? "");

  if (!actuel) return { message: "Indiquez votre mot de passe actuel." };
  if (nouveau.length < LONGUEUR_MINIMALE) {
    return { message: `Le nouveau mot de passe doit contenir au moins ${LONGUEUR_MINIMALE} caractères.` };
  }
  if (nouveau !== confirmation) {
    return { message: "Les deux nouveaux mots de passe ne correspondent pas." };
  }
  if (nouveau === actuel) {
    return { message: "Choisissez un mot de passe différent de l'actuel." };
  }

  try {
    // Il faut être connecté à l'espace équipe.
    if (!(await obtenirAccesAdmin())) {
      return { message: "Votre session a expiré. Reconnectez-vous, puis recommencez." };
    }

    const supabase = await creerClientSession();
    const { data } = await supabase.auth.getClaims();
    const email = data?.claims?.email;
    if (!email) return { message: MESSAGE_PANNE };

    // Le mot de passe actuel est redemandé : un téléphone resté connecté
    // ne suffit pas pour changer le mot de passe.
    const { error: erreurActuel } = await supabase.auth.signInWithPassword({
      email,
      password: actuel,
    });
    if (erreurActuel) return { message: "Le mot de passe actuel est incorrect." };

    const { error } = await supabase.auth.updateUser({ password: nouveau });
    if (error) {
      if (error.code === "same_password") {
        return { message: "Choisissez un mot de passe différent de l'actuel." };
      }
      if (error.code === "weak_password") {
        return { message: "Ce mot de passe est trop faible : allongez-le ou variez les caractères." };
      }
      console.error("Changement de mot de passe en échec :", error.message);
      return { message: MESSAGE_PANNE };
    }

    // Les autres appareils devront se reconnecter avec le nouveau mot de passe.
    await supabase.auth.signOut({ scope: "others" });
  } catch (erreur) {
    console.error("Changement de mot de passe en échec :", erreur.message);
    return { message: MESSAGE_PANNE };
  }

  return {
    ok: true,
    message: "Mot de passe modifié. Vos autres appareils devront se reconnecter.",
  };
}

// Enregistre les informations de la fiche du membre connecté : prénom,
// nom, email de contact, téléphone, études. La base revérifie tout et ne
// touche qu'à la fiche du compte connecté.
// État renvoyé au formulaire : { ok: true, message } ou { message }.
const LIMITES = { prenom: 100, nom: 100, email: 254, tel: 30, etablissement: 150, filiere: 150, annee: 60 };

export async function modifierMesInfos(etatPrecedent, formData) {
  const infos = Object.fromEntries(
    Object.keys(LIMITES).map((champ) => [champ, String(formData.get(champ) ?? "").trim()])
  );

  if (!infos.prenom || !infos.nom) return { message: "Le prénom et le nom sont obligatoires." };
  if (!infos.email) return { message: "L'email de contact est obligatoire." };
  const tropLong = Object.keys(LIMITES).find((champ) => infos[champ].length > LIMITES[champ]);
  if (tropLong) return { message: "Une des informations est trop longue." };

  try {
    const acces = await obtenirAccesAdmin();
    if (!acces) return { message: "Votre session a expiré. Reconnectez-vous, puis recommencez." };

    const r = await modifierMonProfil(acces.supabase, infos);
    if (r.refus) return { message: r.refus };
  } catch (erreur) {
    console.error("Modification du profil en échec :", erreur.message);
    return { message: MESSAGE_PANNE };
  }

  // Le prénom apparaît aussi dans l'en-tête de l'espace équipe.
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Vos informations sont enregistrées." };
}
