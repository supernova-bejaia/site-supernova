"use client";

import { useActionState, useState } from "react";
import { modifierMesInfos } from "@/actions/mon-compte";
import admin from "./Admin.module.css";
import styles from "./MonCompte.module.css";

// « Mes informations » (page Mon compte) : la fiche du membre connecté,
// en lecture ; le bouton « Modifier » ouvre le formulaire à la place.
// Le membre modifie son nom et ses études ; l'email et le téléphone
// (coordonnées) ne changent que par la direction.
//   infos : { prenom, nom, email, tel, etablissement, filiere, annee }
const CHAMPS = [
  { nom: "prenom", libelle: "Prénom", autoComplete: "given-name", requis: true, max: 100 },
  { nom: "nom", libelle: "Nom", autoComplete: "family-name", requis: true, max: 100 },
  { nom: "email", libelle: "Email de contact", coordonnee: true },
  { nom: "tel", libelle: "Téléphone", coordonnee: true },
  { nom: "etablissement", libelle: "Établissement", autoComplete: "organization", max: 150 },
  { nom: "filiere", libelle: "Filière", max: 150 },
  { nom: "annee", libelle: "Année d'études", max: 60, aide: "Ex. : L3, M1…" },
];

export default function MesInformations({ infos }) {
  const [ouvert, setOuvert] = useState(false);
  const [etat, envoyer, enCours] = useActionState(async (precedent, formData) => {
    const resultat = await modifierMesInfos(precedent, formData);
    // Enregistré : retour à la fiche, déjà à jour (page revalidée).
    if (resultat.ok) setOuvert(false);
    return resultat;
  }, { message: "" });

  if (!ouvert) {
    return (
      <>
        <dl className={styles.details}>
          {CHAMPS.map((champ) => (
            <div key={champ.nom}>
              <dt>{champ.libelle}</dt>
              <dd className={infos?.[champ.nom] ? undefined : styles.vide}>
                {infos?.[champ.nom] || "Non renseigné"}
              </dd>
            </div>
          ))}
        </dl>
        {etat?.ok && (
          <p className={styles.succes} role="status">
            {etat.message}
          </p>
        )}
        <button type="button" className={`bouton ${styles.boutonSecondaire}`} onClick={() => setOuvert(true)}>
          Modifier mes informations
        </button>
      </>
    );
  }

  return (
    <form action={envoyer} className={admin.formulaireConnexion}>
      <div className={styles.champsDeux}>
        {CHAMPS.filter((champ) => !champ.coordonnee).map((champ) => (
          <div key={champ.nom} className={admin.champ}>
            <label htmlFor={`profil-${champ.nom}`}>
              {champ.libelle}
              {!champ.requis && <span className={styles.facultatif}> (facultatif)</span>}
            </label>
            <input
              id={`profil-${champ.nom}`}
              name={champ.nom}
              type={champ.type ?? "text"}
              autoComplete={champ.autoComplete ?? "off"}
              defaultValue={infos?.[champ.nom] ?? ""}
              maxLength={champ.max}
              required={champ.requis}
            />
            {champ.aide && <span className={styles.aideChamp}>{champ.aide}</span>}
          </div>
        ))}
      </div>
      <p className={styles.aideChamp}>
        Pour changer votre email de contact ou votre téléphone, adressez-vous au Président ou au Chief
        Supervisor.
      </p>
      {!etat?.ok && (
        <p className={admin.message} role="alert">
          {etat?.message}
        </p>
      )}
      <div className={styles.boutons}>
        <button type="submit" className="bouton" disabled={enCours}>
          {enCours ? "Enregistrement…" : "Enregistrer"}
        </button>
        <button type="button" className={styles.boutonTexte} onClick={() => setOuvert(false)}>
          Annuler
        </button>
      </div>
    </form>
  );
}
