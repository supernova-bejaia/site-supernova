import { Suspense } from "react";
import { listerEquipe } from "@/services/equipe";
import CadreSortie, { EnteteSortie, REFUS_ORGANISER, Refus } from "@/components/sorties/CadreSortie";
import FormulaireAvant from "@/components/sorties/FormulaireAvant";
import articles from "@/components/admin/Articles.module.css";
import pageStyles from "../../../admin.module.css";

export const metadata = {
  title: "Organiser une sortie — Espace équipe",
};

// Partie « Avant » d'une fiche, ou planification d'une idée.
export default function PageModifierSortie({ params, searchParams }) {
  return (
    <div className={`conteneur ${pageStyles.page}`}>
      <Suspense fallback={<p className={pageStyles.chargement}>Chargement…</p>}>
        <CadreSortie params={params}>
          {(contexte) => <Modifier {...contexte} searchParams={searchParams} />}
        </CadreSortie>
      </Suspense>
    </div>
  );
}

async function Modifier({ sortie, droits, supabase, searchParams }) {
  if (!droits.organiser && !droits.planifier) return <Refus>{REFUS_ORGANISER}</Refus>;
  const { etat } = await searchParams;
  const idee = sortie.statut === "IDEE";

  let membres;
  try {
    membres = (await listerEquipe(supabase)).map((m) => ({ id: m.id_personne, nom: `${m.prenom} ${m.nom}` }));
  } catch (erreur) {
    console.error("Liste de l'équipe indisponible :", erreur.message);
    return <Refus>Le formulaire n&apos;a pas pu être chargé. Rechargez la page dans un instant.</Refus>;
  }
  // Le référent a quitté le Noyau : il reste choisi tant qu'on ne le change pas.
  if (sortie.id_referent && !membres.some((m) => m.id === sortie.id_referent)) {
    membres.unshift({ id: sortie.id_referent, nom: `${sortie.referent ?? "Ancien membre"} (a quitté le Noyau)` });
  }

  return (
    <>
      <EnteteSortie
        titre={idee ? "Planifier cette idée" : "Modifier la fiche"}
        retour={idee ? "/admin/sorties" : `/admin/sorties/${sortie.id_sortie}`}
        libelleRetour={idee ? "Sorties" : sortie.titre}
      >
        {idee && sortie.description && <p className={pageStyles.saison}>« {sortie.description} »</p>}
      </EnteteSortie>
      {etat === "refaite" && (
        <p className={articles.notification} role="status">
          La nouvelle fiche est prête, avec l&apos;organisation de la dernière fois. Choisissez la date et vérifiez le
          coût.
        </p>
      )}
      <FormulaireAvant sortie={sortie} membres={membres} />
    </>
  );
}
