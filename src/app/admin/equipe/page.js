import { Suspense } from "react";
import { verifierAccesAdmin } from "@/lib/acces-admin";
import { listerDepartements, listerEquipe } from "@/services/equipe";
import Annuaire from "@/components/annuaire/Annuaire";
import styles from "../admin.module.css";
import Source from "@/components/admin/Source";

export const metadata = {
  title: "Équipe — Espace équipe",
};

// Rubrique Équipe : les membres du Noyau, leurs fonctions et leurs
// départements. Tout membre la consulte (recherche, filtres, tri) ; la
// direction y fait les nominations et les affectations, depuis la fiche de
// chaque membre.
export default function PageEquipe() {
  return (
    <div className={`conteneur ${styles.page}`}>
      <Suspense fallback={<p className={styles.chargement}>Chargement de l&apos;équipe…</p>}>
        <Equipe />
      </Suspense>
    </div>
  );
}

async function Equipe() {
  // Contrôle d'accès avant toute lecture (redirige si refusé).
  const { supabase } = await verifierAccesAdmin();

  let membres;
  let departements;
  try {
    [membres, departements] = await Promise.all([listerEquipe(supabase), listerDepartements(supabase)]);
  } catch (erreur) {
    console.error("Lecture de l'équipe impossible :", erreur.message);
  }

  return (
    <>
      <header className={styles.entete}>
        <div className={styles.titres}>
          <p className="annotation">Noyau</p>
          <h1 className={styles.titre}>Équipe</h1>
          <Source manuel>fonctions et départements attribués par la direction</Source>
        </div>
      </header>

      {membres ? (
        <Annuaire
          personnes={membres.map((membre) => ({
            id: membre.id_personne,
            prenom: membre.prenom,
            nom: membre.nom,
            lien: `/admin/equipe/${membre.id_personne}`,
            departement: membre.departement,
            idDepartement: membre.id_departement,
            fonctions: membre.fonctions,
            niveauFonction: membre.fonctions[0]?.niveau ?? 0,
          }))}
          filtres={["departement", "fonction"]}
          tris={["fonction", "nom", "departement"]}
          departements={departements}
          vide="Personne n'est encore membre du Noyau."
        />
      ) : (
        <p className={styles.erreur} role="alert">
          L&apos;équipe n&apos;a pas pu être chargée. Rechargez la page dans un instant.
        </p>
      )}
    </>
  );
}
