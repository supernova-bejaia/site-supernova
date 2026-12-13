import { Suspense } from "react";
import { aujourdhui } from "@/lib/dates";
import CadreSortie, { EnteteSortie, REFUS_ORGANISER, Refus } from "@/components/sorties/CadreSortie";
import FormulaireApres from "@/components/sorties/FormulaireApres";
import pageStyles from "../../../admin.module.css";

export const metadata = {
  title: "Bilan d'une sortie — Espace équipe",
};

// Partie « Après » d'une fiche.
export default function PageBilanSortie({ params }) {
  return (
    <div className={`conteneur ${pageStyles.page}`}>
      <Suspense fallback={<p className={pageStyles.chargement}>Chargement…</p>}>
        <CadreSortie params={params}>{(contexte) => <Bilan {...contexte} />}</CadreSortie>
      </Suspense>
    </div>
  );
}

function Bilan({ sortie, droits }) {
  if (!droits.organiser) return <Refus>{REFUS_ORGANISER}</Refus>;
  const possible = sortie.date_sortie && sortie.date_sortie <= aujourdhui(new Date());

  return (
    <>
      <EnteteSortie titre="Bilan" retour={`/admin/sorties/${sortie.id_sortie}`} libelleRetour={sortie.titre}>
        <p className={pageStyles.saison}>
          Deux minutes suffisent. Il servira à la personne qui organisera la prochaine sortie.
        </p>
      </EnteteSortie>
      {possible ? (
        <FormulaireApres sortie={sortie} />
      ) : (
        <p className={pageStyles.vide}>
          Le bilan se remplit une fois la sortie passée. {!sortie.date_sortie && "Indiquez d'abord la date dans la fiche."}
        </p>
      )}
    </>
  );
}
