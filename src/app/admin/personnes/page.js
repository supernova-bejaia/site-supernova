import { Suspense } from "react";
import { verifierAccesAdmin } from "@/lib/acces-admin";
import { NIVEAUX } from "@/lib/droits";
import { listerDepartements } from "@/services/equipe";
import { listerPersonnes } from "@/services/personnes";
import Annuaire from "@/components/annuaire/Annuaire";
import styles from "../admin.module.css";
import Source, { Sources } from "@/components/admin/Source";

export const metadata = {
  title: "Annuaire — Espace équipe",
};

// Annuaire : Noyau et Orbite, avec recherche, filtres
// (cercle, département, fonction, centres d'intérêt, établissement,
// filière, année, saison, newsletter) et tri. Head of et plus : la base
// ne livre pas ces fiches aux autres comptes.
export default function PagePersonnes() {
  return (
    <div className={`conteneur ${styles.page}`}>
      <Suspense fallback={<p className={styles.chargement}>Chargement de l&apos;annuaire…</p>}>
        <Personnes />
      </Suspense>
    </div>
  );
}

async function Personnes() {
  // Contrôle d'accès avant toute lecture (redirige si refusé).
  const { supabase, niveau } = await verifierAccesAdmin();

  const entete = (
    <header className={styles.entete}>
      <div className={styles.titres}>
        <p className="annotation">Noyau et Orbite</p>
        <h1 className={styles.titre}>Annuaire</h1>
        <Sources>
          <Source>Orbite : formulaire « Rejoindre » du site</Source>
          <Source manuel>fonctions en cours : attribuées par la direction</Source>
        </Sources>
      </div>
    </header>
  );

  if (niveau < NIVEAUX.HEAD_OF) {
    return (
      <>
        {entete}
        <p className={styles.vide}>L&apos;annuaire est réservé aux Head of et à la direction.</p>
      </>
    );
  }

  let personnes;
  let departements;
  try {
    [personnes, departements] = await Promise.all([listerPersonnes(supabase), listerDepartements(supabase)]);
  } catch (erreur) {
    console.error("Lecture de l'annuaire impossible :", erreur.message);
  }

  return (
    <>
      {entete}
      {personnes ? (
        <Annuaire
          personnes={personnes.map((personne) => ({
            ...personne,
            // Un membre actuel du Noyau s'ouvre sur sa fiche Équipe.
            lien:
              personne.cercle === "NOYAU" && personne.actif
                ? `/admin/equipe/${personne.id}`
                : `/admin/personnes/${personne.id}`,
          }))}
          filtres={[
            "cercle",
            "statut",
            "departement",
            "fonction",
            "centres",
            "etablissement",
            "filiere",
            "annee",
            "saison",
            "newsletter",
          ]}
          tris={["nom", "recents", "anciens", "fonction", "departement"]}
          departements={departements}
          vide="Personne n'est encore inscrit."
        />
      ) : (
        <p className={styles.erreur} role="alert">
          L&apos;annuaire n&apos;a pas pu être chargé. Rechargez la page dans un instant.
        </p>
      )}
    </>
  );
}
