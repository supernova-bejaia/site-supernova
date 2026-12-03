"use client";

import { useActionState } from "react";
import { modifierMonMotDePasse } from "@/actions/mon-compte";
import styles from "./Admin.module.css";

// Formulaire « Changer mon mot de passe » de la page Mon compte.
// Après chaque envoi, React vide les champs (aucun mot de passe ne reste
// affiché) ; un message dit si le changement est enregistré.
export default function FormulaireMonMotDePasse() {
  const [etat, envoyer, enCours] = useActionState(modifierMonMotDePasse, { message: "" });

  return (
    <form action={envoyer} className={styles.formulaireConnexion}>
      <div className={styles.champ}>
        <label htmlFor="mot_de_passe_actuel">Mot de passe actuel</label>
        <input
          id="mot_de_passe_actuel"
          name="mot_de_passe_actuel"
          type="password"
          autoComplete="current-password"
          required
        />
      </div>

      <div className={styles.champ}>
        <label htmlFor="mot_de_passe">Nouveau mot de passe</label>
        <input
          id="mot_de_passe"
          name="mot_de_passe"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
      </div>

      <div className={styles.champ}>
        <label htmlFor="confirmation">Confirmer le nouveau mot de passe</label>
        <input
          id="confirmation"
          name="confirmation"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
      </div>

      {etat?.ok ? (
        <p className={styles.aide} role="status">
          {etat.message}
        </p>
      ) : (
        <p className={styles.message} role="alert">
          {etat?.message}
        </p>
      )}

      <button type="submit" className={`bouton ${styles.boutonPlein}`} disabled={enCours}>
        {enCours ? "Enregistrement…" : "Changer mon mot de passe"}
      </button>
    </form>
  );
}
