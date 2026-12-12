import { Suspense } from "react";
import Link from "next/link";
import { verifierAccesAdmin } from "@/lib/acces-admin";
import { NIVEAUX } from "@/lib/droits";
import { listerDepartements } from "@/services/equipe";
import FormulaireInvitation from "@/components/equipe/FormulaireInvitation";
import articles from "@/components/admin/Articles.module.css";
import styles from "../../admin.module.css";

export const metadata = {
  title: "Inviter un membre — Espace équipe",
};

// Inviter un membre (direction) : sa fiche, son adhésion au Noyau et son
// compte sont créés d'un coup, puis l'invitation part par email.
export default function PageInviter() {
  return (
    <div className={`conteneur ${styles.page}`}>
      <header className={styles.entete}>
        <div className={styles.titres}>
          <Link prefetch={false} href="/admin/equipe" className={articles.retour}>
            <span aria-hidden="true">←</span> Équipe
          </Link>
          <h1 className={styles.titre}>Inviter un membre</h1>
          <p className={styles.saison}>
            Son compte est créé, et un email lui propose de choisir son mot de passe. Si la personne est déjà connue
            (Orbite, événement), sa fiche est reprise telle quelle.
          </p>
        </div>
      </header>
      <Suspense fallback={<p className={styles.chargement}>Chargement…</p>}>
        <Invitation />
      </Suspense>
    </div>
  );
}

async function Invitation() {
  // Contrôle d'accès avant toute lecture (redirige si refusé).
  const { supabase, niveau } = await verifierAccesAdmin();
  if (niveau < NIVEAUX.DIRECTION) {
    return (
      <p className={styles.erreur} role="alert">
        Seuls le Président et le Chief Supervisor invitent un nouveau membre.
      </p>
    );
  }

  let departements;
  try {
    departements = await listerDepartements(supabase);
  } catch (erreur) {
    console.error("Lecture des départements impossible :", erreur.message);
    return (
      <p className={styles.erreur} role="alert">
        Le formulaire n&apos;a pas pu être chargé. Rechargez la page dans un instant.
      </p>
    );
  }
  return <FormulaireInvitation departements={departements} />;
}
