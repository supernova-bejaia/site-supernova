import { Suspense } from "react";
import { verifierAccesAdmin } from "@/lib/acces-admin";
import { listerEquipe } from "@/services/equipe";
import { lireOrganisateur } from "@/services/sorties";
import { EnteteSortie, REFUS_ORGANISER } from "@/components/sorties/CadreSortie";
import FormulaireAvant from "@/components/sorties/FormulaireAvant";
import pageStyles from "../../admin.module.css";

export const metadata = {
  title: "Nouvelle sortie — Espace équipe",
};

// Nouvelle fiche de sortie, sans passer par la boîte à idées.
export default function PageNouvelleSortie() {
  return (
    <div className={`conteneur ${pageStyles.page}`}>
      <EnteteSortie titre="Nouvelle sortie">
        <p className={pageStyles.saison}>
          Seule l&apos;activité est obligatoire : complétez le reste au fur et à mesure.
        </p>
      </EnteteSortie>
      <Suspense fallback={<p className={pageStyles.chargement}>Chargement…</p>}>
        <NouvelleSortie />
      </Suspense>
    </div>
  );
}

async function NouvelleSortie() {
  const { supabase } = await verifierAccesAdmin();
  let organise;
  let membres;
  try {
    [{ organise }, membres] = await Promise.all([lireOrganisateur(supabase), listerEquipe(supabase)]);
  } catch (erreur) {
    console.error("Nouvelle sortie indisponible :", erreur.message);
    return (
      <p className={pageStyles.erreur} role="alert">
        Le formulaire n&apos;a pas pu être chargé. Rechargez la page dans un instant.
      </p>
    );
  }

  if (!organise) {
    return (
      <p className={pageStyles.erreur} role="alert">
        {REFUS_ORGANISER} Vous pouvez proposer une idée.
      </p>
    );
  }
  return <FormulaireAvant membres={membres.map((m) => ({ id: m.id_personne, nom: `${m.prenom} ${m.nom}` }))} />;
}
