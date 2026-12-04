import styles from "./Admin.module.css";

// Les dernières inscriptions à l'Orbite : une ligne par personne (initiales,
// nom, filière et année, date). Les 3 premières, puis les autres derrière
// « Voir les N dernières », pour garder l'accueil court sur téléphone.
const VISIBLES = 3;

export default function DernieresInscriptions({ lignes }) {
  if (!lignes.length) {
    return <p className={styles.vide}>Aucune inscription pour cette saison.</p>;
  }

  const ligne = (inscription) => (
    <li key={inscription.id} className={styles.inscription}>
      <span className={styles.initiales} aria-hidden="true">
        {inscription.prenom.charAt(0)}
        {inscription.nom.charAt(0)}
      </span>
      <span className={styles.personne}>
        <strong>
          {inscription.prenom} {inscription.nom}
        </strong>
        <small>{[inscription.filiere, inscription.annee].filter(Boolean).join(" · ")}</small>
      </span>
      <span className={styles.colonneDate}>{inscription.date}</span>
    </li>
  );

  return (
    <div className={styles.inscriptions}>
      <ul>{lignes.slice(0, VISIBLES).map(ligne)}</ul>
      {lignes.length > VISIBLES && (
        <details className={styles.suite}>
          <summary>Voir les {lignes.length} dernières</summary>
          <ul>{lignes.slice(VISIBLES).map(ligne)}</ul>
        </details>
      )}
    </div>
  );
}
