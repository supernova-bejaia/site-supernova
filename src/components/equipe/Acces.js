"use client";

import { useActionState, useState } from "react";
import { rendreAcces, renvoyerInvitation, retirerAcces } from "@/actions/invitations";
import styles from "./Equipe.module.css";

// Invitations et accès, pour la direction : « Renvoyer l'invitation » (page
// Équipe et fiche), « Retirer l'accès » et « Rendre l'accès » (fiche).

export function RenvoyerInvitation({ idPersonne }) {
  const [etat, envoyer, enCours] = useActionState(renvoyerInvitation, { message: "" });
  return (
    <form action={envoyer} className={styles.action}>
      <input type="hidden" name="id_personne" value={idPersonne} />
      {etat?.ok ? (
        <p className={styles.aide} role="status">
          Invitation renvoyée.
        </p>
      ) : (
        <button type="submit" className={styles.boutonDiscret} disabled={enCours}>
          {enCours ? "Envoi…" : "Renvoyer l'invitation"}
        </button>
      )}
      {etat?.message && (
        <p className={styles.message} role="alert">
          {etat.message}
        </p>
      )}
    </form>
  );
}

// Retirer un accès demande toujours une confirmation.
export function RetirerAcces({ idPersonne, prenom }) {
  const [ouvert, setOuvert] = useState(false);
  const [etat, envoyer, enCours] = useActionState(retirerAcces, { message: "" });

  if (!ouvert) {
    return (
      <button type="button" className={styles.boutonDiscret} onClick={() => setOuvert(true)}>
        Retirer l&apos;accès
      </button>
    );
  }
  return (
    <form action={envoyer} className={styles.confirmation}>
      <input type="hidden" name="id_personne" value={idPersonne} />
      <p className={styles.libelle}>Retirer l&apos;accès de {prenom} ?</p>
      <p className={styles.aide}>
        Cette personne ne pourra plus se connecter, tout de suite. Sa fiche et tout ce qu&apos;elle a créé restent.
        Vous pourrez lui rendre l&apos;accès plus tard.
      </p>
      {etat?.message && (
        <p className={styles.message} role="alert">
          {etat.message}
        </p>
      )}
      <div className={styles.boutons}>
        <button type="submit" className="bouton" disabled={enCours}>
          {enCours ? "Retrait…" : "Confirmer le retrait"}
        </button>
        <button type="button" className={styles.boutonDiscret} onClick={() => setOuvert(false)}>
          Annuler
        </button>
      </div>
    </form>
  );
}

export function RendreAcces({ idPersonne }) {
  const [etat, envoyer, enCours] = useActionState(rendreAcces, { message: "" });
  return (
    <form action={envoyer} className={styles.action}>
      <input type="hidden" name="id_personne" value={idPersonne} />
      <button type="submit" className={styles.boutonDiscret} disabled={enCours}>
        {enCours ? "…" : "Rendre l'accès"}
      </button>
      {etat?.message && (
        <p className={styles.message} role="alert">
          {etat.message}
        </p>
      )}
    </form>
  );
}
