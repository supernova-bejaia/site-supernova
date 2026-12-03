import { obtenirAccesAdmin } from "@/lib/acces-admin";
import { lireMonProfil } from "@/services/profil";
import NavigationEquipe from "./NavigationEquipe";

// Lit, sur le serveur, qui est connecté, puis affiche l'en-tête de
// l'espace équipe avec son prénom et sa fonction.
// Sans session autorisée (page de connexion, par exemple), l'en-tête
// s'affiche sans nom : chaque page protège de toute façon son contenu.
export default async function EnteteEquipe() {
  const acces = await obtenirAccesAdmin();
  const profil = acces ? await lireMonProfil(acces.supabase) : null;

  return <NavigationEquipe profil={profil} />;
}
