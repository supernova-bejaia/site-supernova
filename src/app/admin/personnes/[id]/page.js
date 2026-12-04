import { Suspense } from "react";
import Link from "next/link";
import { verifierAccesAdmin } from "@/lib/acces-admin";
import { NIVEAUX } from "@/lib/droits";
import { dateLongue } from "@/lib/dates";
import { lirePersonne } from "@/services/personnes";
import { Coordonnees, ModifierFiche } from "@/components/equipe/ActionsMembre";
import pageStyles from "../../admin.module.css";
import articlesStyles from "@/components/admin/Articles.module.css";
import styles from "@/components/equipe/Equipe.module.css";

export const metadata = {
  title: "Personne — Espace équipe",
};

const FORMAT_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Fiche d'une personne de l'annuaire (membre de l'Orbite, ou ancien
// membre). Head of et plus ; coordonnées à la demande pour la direction.
export default function PagePersonne({ params }) {
  return (
    <div className={`conteneur ${pageStyles.page}`}>
      <Suspense fallback={<p className={pageStyles.chargement}>Chargement…</p>}>
        <FichePersonne params={params} />
      </Suspense>
    </div>
  );
}

async function FichePersonne({ params }) {
  // Contrôle d'accès avant toute lecture (redirige si refusé).
  const { supabase, niveau } = await verifierAccesAdmin();
  const { id } = await params;

  const retour = (
    <Link prefetch={false} href="/admin/personnes" className={articlesStyles.retour}>
      <span aria-hidden="true">←</span> Annuaire
    </Link>
  );

  let personne = null;
  let panne = false;
  if (niveau >= NIVEAUX.HEAD_OF && FORMAT_UUID.test(id)) {
    try {
      personne = await lirePersonne(supabase, id);
    } catch (erreur) {
      console.error("Lecture d'une personne impossible :", erreur.message);
      panne = true;
    }
  }

  if (!personne) {
    return (
      <>
        <header className={pageStyles.entete}>
          <div className={pageStyles.titres}>{retour}</div>
        </header>
        <p className={pageStyles.erreur} role="alert">
          {panne
            ? "Cette fiche n'a pas pu être chargée. Rechargez la page dans un instant."
            : "Cette fiche n'existe pas, ou vous n'y avez pas accès."}
        </p>
      </>
    );
  }

  const scolarite = [personne.etablissement, personne.filiere, personne.annee].filter(Boolean).join(" · ");

  return (
    <article className={styles.fiche}>
      <header className={pageStyles.entete}>
        <div className={pageStyles.titres}>
          {retour}
          <h1 className={pageStyles.titre}>
            {personne.prenom} {personne.nom}
          </h1>
          <p className={styles.depuis}>
            {personne.cercle === "NOYAU" ? "Noyau" : "Orbite"}
            {personne.enAttente
              ? " · en attente de renouvellement"
              : personne.actif
                ? ""
                : " · adhésion terminée"}{" "}
            · depuis le {dateLongue(personne.depuis)}
          </p>
        </div>
      </header>

      <section className={styles.bloc} aria-labelledby="titre-profil">
        <h2 id="titre-profil" className={styles.titreBloc}>
          Profil
        </h2>
        <dl className={styles.carte}>
          <div className={styles.element}>
            <dt className={styles.depuis}>Études</dt>
            <dd>{scolarite || "Non renseignées"}</dd>
          </div>
          <div className={styles.element}>
            <dt className={styles.depuis}>Centres d&apos;intérêt</dt>
            <dd>{personne.centres.length ? personne.centres.join(", ") : "Aucun"}</dd>
          </div>
          <div className={styles.element}>
            <dt className={styles.depuis}>Newsletter</dt>
            <dd>{personne.newsletter ? "Abonné·e" : "Non"}</dd>
          </div>
        </dl>
      </section>

      {niveau >= NIVEAUX.DIRECTION && (
        <section className={styles.bloc} aria-labelledby="titre-coordonnees">
          <h2 id="titre-coordonnees" className={styles.titreBloc}>
            Coordonnées et fiche
          </h2>
          <div className={styles.carte}>
            <div className={styles.element}>
              <Coordonnees idPersonne={personne.id} />
            </div>
            <div className={styles.element}>
              <ModifierFiche idPersonne={personne.id} />
            </div>
          </div>
        </section>
      )}

      <section className={styles.bloc} aria-labelledby="titre-adhesions">
        <h2 id="titre-adhesions" className={styles.titreBloc}>
          Adhésions
        </h2>
        <ul className={styles.carte}>
          {personne.adhesions.map((adhesion) => (
            <li key={adhesion.id} className={styles.element}>
              <span className={styles.elementTexte}>
                <strong>
                  {adhesion.cercle === "NOYAU" ? "Noyau" : "Orbite"} · {adhesion.saison}
                </strong>
                <span className={styles.depuis}>
                  {adhesion.statut === "ACTIVE"
                    ? `en cours depuis le ${dateLongue(adhesion.debut)}`
                    : adhesion.statut === "SUSPENDUE"
                      ? "en attente de renouvellement (formulaire « Rejoindre »)"
                      : `du ${dateLongue(adhesion.debut)}${adhesion.fin ? ` au ${dateLongue(adhesion.fin)}` : ""}`}
                </span>
                {adhesion.attentes && <span className={styles.depuis}>« {adhesion.attentes} »</span>}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
