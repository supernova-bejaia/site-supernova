"use client";

import { useSyncExternalStore } from "react";
import { CLE_SOURCES, CLE_THEME, ID_ESPACE } from "@/lib/preferences-equipe";
import styles from "./PreferencesEquipe.module.css";

// Bouton « Thème clair / sombre » et case « D'où viennent les données ? »
// (étiquette « Automatique » ou « Saisi à la main » sous chaque bloc).
// Voir lib/preferences-equipe.js.

const EVENEMENT = "preferences-equipe";

const cadre = () => document.getElementById(ID_ESPACE);

function abonner(rappel) {
  window.addEventListener(EVENEMENT, rappel);
  return () => window.removeEventListener(EVENEMENT, rappel);
}

function enregistrer(cle, valeur) {
  try {
    localStorage.setItem(cle, valeur);
  } catch {
    // Navigation privée : la préférence vaut pour cette visite seulement.
  }
  window.dispatchEvent(new Event(EVENEMENT));
}

const lireClair = () => cadre()?.dataset.theme === "clair";
const lireSources = () => cadre()?.dataset.sources !== undefined;

export default function PreferencesEquipe() {
  const clair = useSyncExternalStore(abonner, lireClair, () => false);
  const sources = useSyncExternalStore(abonner, lireSources, () => false);

  function changerTheme() {
    const suivant = clair ? "sombre" : "clair";
    cadre().dataset.theme = suivant;
    enregistrer(CLE_THEME, suivant);
  }

  function changerSources(evenement) {
    const coche = evenement.target.checked;
    if (coche) cadre().dataset.sources = "";
    else delete cadre().dataset.sources;
    enregistrer(CLE_SOURCES, coche ? "1" : "0");
  }

  return (
    <div className={styles.preferences}>
      <button type="button" className={styles.theme} onClick={changerTheme}>
        <span aria-hidden="true">{clair ? "☾" : "☀"}</span>
        {clair ? "Thème sombre" : "Thème clair"}
      </button>
      <label className={styles.case}>
        <input type="checkbox" checked={sources} onChange={changerSources} />
        D&apos;où viennent les données ?
      </label>
    </div>
  );
}
