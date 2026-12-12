import { Suspense } from "react";
import FormulaireNouveauMotDePasse from "@/components/admin/FormulaireNouveauMotDePasse";
import styles from "../admin.module.css";

export const metadata = {
  title: "Bienvenue — Espace équipe",
};

// Page ouverte depuis l'email d'invitation : le nouveau membre choisit son
// mot de passe, puis entre directement dans l'espace équipe. Comme
// /admin/reset-password, elle s'ouvre sans être connecté.
export default function PageInvitation() {
  return (
    <div className={`conteneur ecran-connexion ${styles.pageConnexion}`}>
      <div className={styles.carteConnexion}>
        <p className="annotation">Espace équipe</p>
        <h1 className={styles.titreConnexion}>Bienvenue dans l&apos;équipe</h1>

        {/* Nécessaire à la lecture de l'adresse par le formulaire. */}
        <Suspense fallback={null}>
          <FormulaireNouveauMotDePasse invitation />
        </Suspense>
      </div>
    </div>
  );
}
