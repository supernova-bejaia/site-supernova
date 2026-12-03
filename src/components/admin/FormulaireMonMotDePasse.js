"use client";

import { useActionState, useState } from "react";
import { modifierMonMotDePasse } from "@/actions/mon-compte";
import admin from "./Admin.module.css";
import styles from "./MonCompte.module.css";

// « Changer de mot de passe » (page Mon compte) : les champs n'apparaissent
// qu'après un appui sur le bouton. Après chaque envoi, React vide les
// champs (aucun mot de passe ne reste affiché) ; une fois le changement
// enregistré, le formulaire se referme et un message le confirme.
export default function FormulaireMonMotDePasse() {
  const [ouvert, setOuvert] = useState(false);
  const [etat, envoyer, enCours] = useActionState(async (precedent, formData) => {
    const resultat = await modifierMonMotDePasse(precedent, formData);
    if (resultat.ok) setOuvert(false);
    return resultat;
  }, { message: "" });

  if (!ouvert) {
    return (
      <>
        {etat?.ok && (
          <p className={styles.succes} role="status">
            {etat.message}
          </p>
        )}
        <button type="button" className={`bouton ${styles.boutonSecondaire}`} onClick={() => setOuvert(true)}>
          Changer de mot de passe
        </button>
      </>
    );
  }

  return (
    <form action={envoyer} className={admin.formulaireConnexion}>
      <div className={admin.champ}>
        <label htmlFor="mot_de_passe_actuel">Mot de passe actuel</label>
        <input
          id="mot_de_passe_actuel"
          name="mot_de_passe_actuel"
          type="password"
          autoComplete="current-password"
          required
          autoFocus
        />
      </div>

      <div className={admin.champ}>
        <label htmlFor="mot_de_passe">Nouveau mot de passe</label>
        <input
          id="mot_de_passe"
          name="mot_de_passe"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
        <span className={styles.aideChamp}>8 caractères au moins.</span>
      </div>

      <div className={admin.champ}>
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

      {!etat?.ok && (
        <p className={admin.message} role="alert">
          {etat?.message}
        </p>
      )}

      <div className={styles.boutons}>
        <button type="submit" className="bouton" disabled={enCours}>
          {enCours ? "Enregistrement…" : "Enregistrer le mot de passe"}
        </button>
        <button type="button" className={styles.boutonTexte} onClick={() => setOuvert(false)}>
          Annuler
        </button>
      </div>
    </form>
  );
}
