import { Suspense } from "react";
import { verifierAccesAdmin } from "@/lib/acces-admin";
import { EnteteSortie } from "@/components/sorties/CadreSortie";
import FormulaireIdee from "@/components/sorties/FormulaireIdee";
import pageStyles from "../../admin.module.css";

export const metadata = {
  title: "Proposer une sortie — Espace équipe",
};

// Boîte à idées : toute l'équipe peut proposer une sortie.
export default function PageIdee() {
  return (
    <div className={`conteneur ${pageStyles.page}`}>
      <EnteteSortie titre="Proposer une idée">
        <p className={pageStyles.saison}>Un titre suffit. L&apos;équipe Membership s&apos;occupe du reste.</p>
      </EnteteSortie>
      <Suspense fallback={<p className={pageStyles.chargement}>Chargement…</p>}>
        <Idee />
      </Suspense>
    </div>
  );
}

async function Idee() {
  await verifierAccesAdmin();
  return <FormulaireIdee />;
}
