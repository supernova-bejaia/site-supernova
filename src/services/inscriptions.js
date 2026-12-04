import { creerClientSupabase } from "@/lib/supabase/server";

// Service « inscriptions » : tout ce qui écrit une inscription dans la base.
// Les Server Actions passent par ici ; elles ne parlent jamais directement
// à Supabase.

// La base limite les inscriptions en masse (5 envois par heure pour un même
// email, 300 en 10 minutes pour tout le site) : erreur TROP_DE_DEMANDES.
const tropDeDemandes = (error) => Boolean(error?.message?.includes("TROP_DE_DEMANDES"));

// Enregistre une inscription à l'Orbite pour la saison active.
// « valeurs » est l'objet déjà validé par lib/validation.js.
// Renvoie { trop: true } si la base demande d'attendre ; lève une erreur
// pour tout autre échec.
export async function enregistrerInscriptionOrbite(valeurs) {
  const supabase = creerClientSupabase();

  const { error } = await supabase.rpc("inscrire_orbite", {
    p_nom: valeurs.nom,
    p_prenom: valeurs.prenom,
    p_email: valeurs.email,
    p_tel: valeurs.tel,
    p_etablissement: valeurs.etablissement,
    p_filiere: valeurs.filiere,
    p_annee: valeurs.annee,
    p_centres_interet: valeurs.centresInteret,
    p_attentes: valeurs.attentes || null,
    p_consentement_newsletter: valeurs.consentementNewsletter,
  });

  if (tropDeDemandes(error)) return { trop: true };
  if (error) throw error;
  return { trop: false };
}

// Inscrit une personne à un événement, et à l'Orbite si elle l'a demandé.
// « valeurs » est l'objet déjà validé par lib/validation-evenement.js.
// Renvoie { ferme: true } si l'événement n'accepte pas (ou plus)
// d'inscription, { trop: true } si la base demande d'attendre ; lève une
// erreur pour tout autre échec.
export async function enregistrerInscriptionEvenement(idEvenement, valeurs, rejoindreOrbite) {
  const supabase = creerClientSupabase();

  const { error } = await supabase.rpc("inscrire_evenement", {
    p_id_evenement: idEvenement,
    p_nom: valeurs.nom,
    p_prenom: valeurs.prenom,
    p_email: valeurs.email,
    p_tel: valeurs.tel,
    p_rejoindre_orbite: rejoindreOrbite,
  });

  if (error?.message?.includes("INSCRIPTIONS_FERMEES")) return { ferme: true };
  if (tropDeDemandes(error)) return { trop: true };
  if (error) throw error;
  return { ferme: false };
}
