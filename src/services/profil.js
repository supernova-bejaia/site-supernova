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
