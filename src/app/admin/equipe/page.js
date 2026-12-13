import { Suspense } from "react";
import Link from "next/link";
import { verifierAccesAdmin } from "@/lib/acces-admin";
import { dateEnLettres } from "@/lib/dates";
import { NIVEAUX } from "@/lib/droits";
import { listerDepartements, listerEquipe } from "@/services/equipe";
import { listerInvitations } from "@/services/invitations";
import Annuaire from "@/components/annuaire/Annuaire";
import { RenvoyerInvitation } from "@/components/equipe/Acces";
import equipe from "@/components/equipe/Equipe.module.css";
import styles from "../admin.module.css";
import Source from "@/components/admin/Source";

export const metadata = {
  title: "Équipe — Espace équipe",
};

// Rubrique Équipe : les membres du Noyau, leurs fonctions et leurs
// départements. Tout membre la consulte (recherche, filtres, tri) ; la
// direction y invite les nouveaux membres et y suit les invitations en
// attente ; elle fait les nominations et les affectations depuis la fiche de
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
  const { supabase, niveau } = await verifierAccesAdmin();
  const direction = niveau >= NIVEAUX.DIRECTION;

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
        {direction && (
          <Link href="/admin/equipe/inviter" prefetch={false} className="bouton">
            + Inviter un membre
          </Link>
        )}
      </header>

      {direction && <InvitationsEnAttente supabase={supabase} />}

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

// Les invités qui ne sont pas encore entrés (direction). Rien ne s'affiche
// s'il n'y en a pas.
async function InvitationsEnAttente({ supabase }) {
  let invitations = [];
  try {
    invitations = await listerInvitations(supabase);
  } catch (erreur) {
    console.error("Lecture des invitations impossible :", erreur.message);
  }
  if (invitations.length === 0) return null;

  return (
    <section className={equipe.invitations} aria-labelledby="titre-invitations">
      <h2 id="titre-invitations" className={equipe.titreBloc}>
        Invitations en attente ({invitations.length})
      </h2>
      <ul className={equipe.carte}>
        {invitations.map((invitation) => (
          <li key={invitation.id_personne} className={equipe.element}>
            <span className={equipe.elementTexte}>
              <strong>
                {invitation.prenom} {invitation.nom}
              </strong>
              <span className={equipe.depuis}>
                {invitation.email} · envoyée le {dateEnLettres(invitation.envoyee_le)}
                {invitation.lien_ouvert && " · lien ouvert, mot de passe pas encore choisi"}
              </span>
            </span>
            <RenvoyerInvitation idPersonne={invitation.id_personne} />
          </li>
        ))}
      </ul>
    </section>
  );
}
