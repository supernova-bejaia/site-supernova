import { listerArticles, listerMesArticles } from "@/services/articles-admin";
import { listerEvenements, listerMesEvenements } from "@/services/evenements-admin";

// Données de l'accueil de l'espace équipe, propres au compte connecté.
//
//   brouillons : mes articles et événements encore en brouillon (tout le
//                monde) ;
//   aTraiter   : ce qui attend une décision (Head of et plus) : brouillons
//                de toute l'équipe, photos envoyées pas encore validées ;
//   prochain   : le prochain événement publié, avec ses inscrits (tout le
//                monde), ou null.
//
// La base ne renvoie de toute façon que ce que le compte a le droit de lire.
export async function obtenirAccueil(supabase, { voirATraiter, maintenant = new Date() }) {
  const [articles, mesArticles, evenements, mesEvenements, photos] = await Promise.all([
    listerArticles(supabase),
    listerMesArticles(supabase),
    listerEvenements(supabase),
    listerMesEvenements(supabase),
    voirATraiter ? compterPhotosAValider(supabase) : 0,
  ]);

  const articlesBrouillon = articles.filter((article) => article.statut === "BROUILLON");
  const evenementsBrouillon = evenements.filter((evenement) => evenement.statut === "BROUILLON");

  const brouillons = [
    ...evenementsBrouillon
      .filter((evenement) => mesEvenements.has(evenement.id_evenement))
      .map((evenement) => ({
        type: "Événement",
        titre: evenement.titre,
        debut: evenement.debut,
        lien: `/admin/evenements/${evenement.id_evenement}`,
      })),
    ...articlesBrouillon
      .filter((article) => mesArticles.has(article.id_article))
      .map((article) => ({
        type: "Article",
        titre: article.titre,
        lien: `/admin/articles/${article.id_article}`,
      })),
  ];

  // Le plus proche des événements publiés à venir (la liste va du plus
  // récent au plus ancien).
  const prochain =
    evenements
      .filter((evenement) => evenement.statut === "PUBLIE" && new Date(evenement.debut) >= maintenant)
      .at(-1) ?? null;

  return {
    brouillons,
    prochain: prochain && {
      titre: prochain.titre,
      debut: prochain.debut,
      nombreInscrits: prochain.nombreInscrits,
      lien: `/admin/evenements/${prochain.id_evenement}/inscrits`,
    },
    aTraiter: voirATraiter
      ? {
          evenements: evenementsBrouillon.length,
          articles: articlesBrouillon.length,
          photos,
        }
      : null,
  };
}

// Photos d'événements envoyées par l'équipe et pas encore validées.
async function compterPhotosAValider(supabase) {
  const { count, error } = await supabase
    .from("photo_evenement")
    .select("id_photo", { count: "exact", head: true })
    .eq("validee", false);
  if (error) throw new Error(error.message);
  return count ?? 0;
}
