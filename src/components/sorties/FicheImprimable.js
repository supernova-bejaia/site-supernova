import Image from "next/image";
import { dateLongue, horaire } from "@/lib/dates";
import { COMETE } from "@/lib/marque";
import { A_REFAIRE, RAPPEL_COUT, RAPPEL_PHOTO, dinars } from "@/lib/sorties";
import styles from "./FicheImprimable.module.css";

// La fiche papier « Fiche Sortie », remplie : une page A4, dans l'ordre et
// le dessin du modèle du département Membership (Fiche_Sortie_Supernova).
// Toujours claire, quel que soit le thème de l'espace équipe. Une case vide
// reste vide : elle se remplit au stylo.
//
// La classe globale « fiche-imprimable » sert à Espace.module.css, qui
// retire le cadre de l'espace équipe à l'impression.
export default function FicheImprimable({ sortie }) {
  return (
    <article className={`fiche-imprimable ${styles.feuille}`} aria-label={`Fiche de la sortie ${sortie.titre}`}>
      <header className={styles.bandeau}>
        <svg className={styles.comete} viewBox="0 0 640 480" aria-hidden="true">
          <path d={COMETE} fillRule="evenodd" />
        </svg>
        <Image
          className={styles.logo}
          src="/marque/logo-supernova-blanc.png"
          alt="Supernova"
          width={1537}
          height={195}
          sizes="480px"
          loading="eager"
        />
        <p className={styles.surtitre}>Département Membership · Une fiche par sortie</p>
        <p className={styles.titre}>Fiche Sortie</p>
        <p className={styles.intro}>
          On remplit la partie Avant pour organiser la sortie, la partie Après dans les 2 jours qui suivent. La fiche
          sert à celui qui organisera la prochaine sortie.
        </p>
      </header>

      <div className={styles.corps}>
        <h2 className={styles.section}>Avant la sortie</h2>
        <dl className={styles.tableau}>
          <Ligne libelle="Activité">{sortie.titre}</Ligne>
          <Ligne libelle="Date">{sortie.date_sortie && dateLongue(sortie.date_sortie)}</Ligne>
          <div className={styles.double}>
            <Ligne libelle="Heure de rendez-vous">{horaire(sortie.heure_rdv)}</Ligne>
            <Ligne libelle="Heure de fin">{horaire(sortie.heure_fin)}</Ligne>
          </div>
          <Ligne libelle="Lieu">{sortie.lieu}</Ligne>
          <Ligne libelle="Réservation nécessaire">
            <Case cochee={sortie.reservation === true}>oui</Case>
            <Case cochee={sortie.reservation === false}>non</Case>
          </Ligne>
          <Ligne libelle="Coût par personne en DA">{dinars(sortie.cout_personne)}</Ligne>
          <Ligne libelle="Ce qui est compris">{sortie.compris}</Ligne>
          <Ligne libelle="Trajet aller">{sortie.trajet_aller}</Ligne>
          <Ligne libelle="Trajet retour">{sortie.trajet_retour}</Ligne>
          <Ligne libelle="Plan B (pluie, lieu fermé)">{sortie.plan_b}</Ligne>
          <Ligne libelle="Référent le jour J">{sortie.referent}</Ligne>
        </dl>

        <div className={styles.rappel}>
          <strong>Rappel</strong>
          <p>
            {RAPPEL_COUT} {RAPPEL_PHOTO}
          </p>
        </div>

        <h2 className={styles.section}>Après la sortie</h2>
        <dl className={styles.tableau}>
          <div className={styles.double}>
            <Ligne libelle="Présents (nombre)">{sortie.presents}</Ligne>
            <Ligne libelle="Coût réel par personne">{dinars(sortie.cout_reel)}</Ligne>
          </div>
        </dl>
        <div className={styles.encadres}>
          <div>
            <h3>Ce qui a marché</h3>
            <p>{sortie.a_marche}</p>
          </div>
          <div>
            <h3>Ce qui a coincé</h3>
            <p>{sortie.a_coince}</p>
          </div>
        </div>
        <dl className={styles.tableau}>
          <Ligne libelle="À refaire ?">
            {Object.entries(A_REFAIRE).map(([code, libelle]) => (
              <Case key={code} cochee={sortie.a_refaire === code}>
                {libelle.toLowerCase()}
              </Case>
            ))}
            {sortie.a_refaire_precision}
          </Ligne>
          <Ligne libelle="Photos rangées où">
            {sortie.lien_photos && <span className={styles.adresse}>{sortie.lien_photos}</span>}
          </Ligne>
        </dl>
      </div>

      <footer className={styles.pied}>Document interne · Département Membership</footer>
    </article>
  );
}

function Ligne({ libelle, children }) {
  return (
    <div className={styles.ligne}>
      <dt>{libelle}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Case({ cochee, children }) {
  return (
    <span className={styles.choix}>
      <span className={styles.case} role="img" aria-label={cochee ? "Coché :" : "Non coché :"}>
        {cochee && "✕"}
      </span>
      {children}
    </span>
  );
}
