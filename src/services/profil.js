// Profil du compte connecté : nom, département, fonctions en cours et
// niveau de droits (fonction mon_profil() de la base, qui ne renvoie que
// ce qui concerne la personne connectée).
//
// Renvoie null si le compte n'est relié à aucune personne, ou si la
// lecture échoue : l'espace équipe s'affiche alors sans le nom.
export async function lireMonProfil(supabase) {
  const { data, error } = await supabase.rpc("mon_profil");
  if (error) {
    console.error("Lecture du profil impossible :", error.message);
    return null;
  }
  return data ?? null;
}

// Modifie la fiche du compte connecté (et seulement elle : la base le
// garantit). Renvoie { ok: true } ou { refus: message } quand la base
// refuse pour une raison prévue (email déjà pris, champ invalide…).
const REFUS_PREVUS = new Set(["42501", "22023"]);

export async function modifierMonProfil(supabase, infos) {
  const { error } = await supabase.rpc("modifier_mon_profil", {
    p_prenom: infos.prenom,
    p_nom: infos.nom,
    p_email: infos.email,
    p_tel: infos.tel,
    p_etablissement: infos.etablissement,
    p_filiere: infos.filiere,
    p_annee: infos.annee,
  });
  if (!error) return { ok: true };
  if (REFUS_PREVUS.has(error.code)) return { refus: error.message };
  throw new Error(error.message);
}
