"use server";

import { obtenirAccesAdmin } from "@/lib/acces-admin";

// Retient, sur le compte connecté, que l'application « Espace équipe » est
// installée : le bouton « Installer l'application » du tableau de bord ne
// s'affiche plus, même dans le navigateur (sur iPhone, l'application et
// Safari ne partagent rien : seul le compte fait le lien).
//
// Gardé dans user_metadata du compte (Supabase Auth) : une simple
// préférence d'affichage, que la personne peut écrire elle-même. Aucun
// droit n'en dépend. Le jeton est renouvelé pour que la page le voie tout
// de suite.
//
// Renvoie vrai si c'est retenu (faux sans session : on réessaiera).
export async function noterApplicationInstallee() {
  const acces = await obtenirAccesAdmin();
  if (!acces) return false;

  const { error } = await acces.supabase.auth.updateUser({ data: { application_installee: true } });
  if (error) {
    console.error("Installation de l'application non retenue :", error.message);
    return false;
  }
  await acces.supabase.auth.refreshSession();
  return true;
}
