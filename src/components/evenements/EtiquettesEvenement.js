import styles from "./Evenements.module.css";

// La mention « Annulé » d'un événement, partagée par tous les composants
// d'événement. (Pas de catégorie : le cadrage ne distingue pas de types
// d'événements.)
export default function EtiquettesEvenement({ evenement }) {
  if (!evenement.annule) return null;

  return (
    <p className={styles.etiquettes}>
      <span className={`annotation ${styles.annule}`}>Annulé</span>
    </p>
  );
}
