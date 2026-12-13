"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import articles from "@/components/admin/Articles.module.css";
import evenements from "@/components/admin/Evenements.module.css";

// Cadre commun aux trois formulaires des sorties (idée, « Avant »,
// « Après ») : envoi, messages, retour au premier champ en erreur. Les
// champs ne sont pas contrôlés par React : ils gardent leur saisie si le
// serveur signale une erreur.
//
//   action   : Server Action (actions/sorties.js)
//   id       : la sortie modifiée ; vide pour une nouvelle
//   versPage : adresse ouverte une fois enregistré ; « :id » est remplacé
//   bouton   : texte du bouton
//   children : fonction qui reçoit les erreurs, par champ

const ETAT_INITIAL = { ok: false, message: "", erreurs: {} };
const MESSAGE_ENVOI =
  "L'envoi a échoué. Vérifiez votre connexion, puis réessayez : votre saisie est conservée.";

export default function Formulaire({ action, id = "", versPage, bouton, children }) {
  const [etat, envoyer, enCours] = useActionState(async (precedent, donnees) => {
    try {
      return await action(precedent, donnees);
    } catch {
      return { ok: false, message: MESSAGE_ENVOI, erreurs: {} };
    }
  }, ETAT_INITIAL);
  const formulaire = useRef(null);

  function soumettre(evenement) {
    evenement.preventDefault();
    if (enCours) return;
    const donnees = new FormData(evenement.currentTarget);
    startTransition(() => envoyer(donnees));
  }

  useEffect(() => {
    if (etat.ok) {
      // Rechargement complet voulu : la page relit la sortie enregistrée.
      window.location.assign(versPage.replace(":id", etat.id));
      return;
    }
    const premier = Object.keys(etat.erreurs ?? {})[0];
    const champ = premier && formulaire.current?.elements.namedItem(premier);
    champ?.focus?.();
  }, [etat, versPage]);

  return (
    <form
      ref={formulaire}
      className={`${articles.editeur} ${evenements.formulaire}`}
      onSubmit={soumettre}
      noValidate
    >
      <input type="hidden" name="id" value={id} />
      {children(etat.erreurs ?? {})}
      <div className={articles.barreActions}>
        <p className={articles.message} role="alert">
          {etat.ok ? "" : etat.message}
        </p>
        <div className={articles.actions}>
          <button type="submit" className="bouton" disabled={enCours || etat.ok}>
            {enCours || etat.ok ? "Enregistrement…" : bouton}
          </button>
        </div>
      </div>
    </form>
  );
}
