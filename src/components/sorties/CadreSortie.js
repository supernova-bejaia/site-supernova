import Link from "next/link";
import { verifierAccesAdmin } from "@/lib/acces-admin";
import { droitsSortie } from "@/lib/droits";
import { FORMAT_UUID } from "@/lib/validation";
import { lireOrganisateur, lireSortie } from "@/services/sorties";
import pageStyles from "@/app/admin/admin.module.css";
import articles from "@/components/admin/Articles.module.css";

// Cadre commun aux pages d'une sortie (fiche, modifier, bilan, imprimer) :
//   1. contrôle d'accès, avant toute lecture ;
//   2. lecture de la sortie et des droits (lib/droits.js) ;
//   3. « children » : une fonction qui reçoit { sortie, droits, supabase }.
export default async function CadreSortie({ params, children }) {
  const { supabase, niveau } = await verifierAccesAdmin();
  const { id } = await params;

  let sortie = null;
  let droits = null;
  let panne = false;
  if (FORMAT_UUID.test(id)) {
    try {
      const [lue, organisateur] = await Promise.all([lireSortie(supabase, id), lireOrganisateur(supabase)]);
      sortie = lue;
      if (sortie) droits = droitsSortie(sortie, { niveau, ...organisateur });
    } catch (erreur) {
      console.error("Lecture d'une sortie impossible :", erreur.message);
      panne = true;
    }
  }

  if (!sortie) {
    return (
      <Refus>
        {panne
          ? "La sortie n'a pas pu être chargée. Rechargez la page dans un instant."
          : "Cette sortie n'existe pas, ou plus."}
      </Refus>
    );
  }
  return children({ sortie, droits, supabase });
}

// Lien de retour, titre et sous-titre d'une page de la rubrique.
export function EnteteSortie({ retour = "/admin/sorties", libelleRetour = "Sorties", titre, children }) {
  return (
    <header className={pageStyles.entete}>
      <div className={pageStyles.titres}>
        <Link prefetch={false} href={retour} className={articles.retour}>
          <span aria-hidden="true">←</span> {libelleRetour}
        </Link>
        <h1 className={pageStyles.titre}>{titre}</h1>
        {children}
      </div>
    </header>
  );
}

export function Refus({ children }) {
  return (
    <>
      <EnteteSortie titre="Sorties" />
      <p className={pageStyles.erreur} role="alert">
        {children}
      </p>
    </>
  );
}

export const REFUS_ORGANISER = "Seules l'équipe Membership et la direction organisent les sorties.";
