import { Suspense } from "react";
import Link from "next/link";
import CadreSortie, { Refus } from "@/components/sorties/CadreSortie";
import BoutonImprimer from "@/components/sorties/BoutonImprimer";
import FicheImprimable from "@/components/sorties/FicheImprimable";
import articles from "@/components/admin/Articles.module.css";
import styles from "@/components/sorties/FicheImprimable.module.css";
import pageStyles from "../../../admin.module.css";

export const metadata = {
  title: "Fiche Sortie à imprimer — Espace équipe",
};

// La fiche au format du modèle papier, prête à imprimer (toute l'équipe).
export default function PageImprimerSortie({ params }) {
  return (
    <div className={`conteneur ${pageStyles.page}`}>
      <Suspense fallback={<p className={pageStyles.chargement}>Chargement…</p>}>
        <CadreSortie params={params}>{(contexte) => <Feuille {...contexte} />}</CadreSortie>
      </Suspense>
    </div>
  );
}

function Feuille({ sortie }) {
  if (sortie.statut === "IDEE") return <Refus>Une idée n&apos;a pas encore de fiche : planifiez-la d&apos;abord.</Refus>;
  return (
    <>
      <div className={styles.barre}>
        <Link prefetch={false} href={`/admin/sorties/${sortie.id_sortie}`} className={articles.retour}>
          <span aria-hidden="true">←</span> {sortie.titre}
        </Link>
        <BoutonImprimer />
      </div>
      <FicheImprimable sortie={sortie} />
    </>
  );
}
