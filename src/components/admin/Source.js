import styles from "./Espace.module.css";

// Étiquette « D'où viennent les données ? », sous un bloc de l'espace
// équipe. Visible seulement quand la case est cochée (PreferencesEquipe).
//   <Source>formulaire « Rejoindre » du site</Source>             ⟳ Automatique
//   <Source manuel>présents pointés sur place</Source>            ✎ Saisi à la main
export default function Source({ manuel = false, children }) {
  return (
    <p className={`${styles.source} ${manuel ? styles.manuel : styles.auto}`}>
      <strong>
        <span aria-hidden="true">{manuel ? "✎" : "⟳"}</span> {manuel ? "Saisi à la main" : "Automatique"}
      </strong>{" "}
      <span>· {children}</span>
    </p>
  );
}

// Plusieurs étiquettes côte à côte (un bloc qui mêle les deux).
export function Sources({ children }) {
  return <div className={styles.sources}>{children}</div>;
}
