"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { inviterMembre } from "@/actions/invitations";
import { AUTRE, ETABLISSEMENTS, FILIERES, NIVEAUX } from "@/lib/formulaire-orbite";
import { Champ } from "@/components/admin/FormulaireArticle";
import articles from "@/components/admin/Articles.module.css";
import evenements from "@/components/admin/Evenements.module.css";
import styles from "./Equipe.module.css";

const MESSAGE_ENVOI =
  "L'envoi a échoué. Vérifiez votre connexion, puis rechargez la page Équipe pour voir si l'invitation est partie.";

async function envoyer(etatPrecedent, donnees) {
  try {
    return await inviterMembre(etatPrecedent, donnees);
  } catch {
    return { message: MESSAGE_ENVOI };
  }
}

// « Inviter un membre » : le formulaire, puis la confirmation. « Inviter
// quelqu'un d'autre » repart d'un formulaire vide (nouvelle clé React).
//   departements : départements actifs [{ id_departement, nom }]
export default function FormulaireInvitation({ departements }) {
  const [tour, setTour] = useState(0);
  return <Formulaire key={tour} departements={departements} recommencer={() => setTour(tour + 1)} />;
}

function Formulaire({ departements, recommencer }) {
  const [etat, soumettreAction, enCours] = useActionState(envoyer, { message: "" });
  const [etablissement, setEtablissement] = useState("");
  const formulaire = useRef(null);
  const erreurs = etat.erreurs ?? {};

  // Les champs gardent leur saisie si le serveur signale une erreur.
  function soumettre(evenement) {
    evenement.preventDefault();
    if (enCours) return;
    const donnees = new FormData(evenement.currentTarget);
    startTransition(() => soumettreAction(donnees));
  }

  // Le curseur va sur le premier champ à corriger.
  useEffect(() => {
    const premier = Object.keys(etat.erreurs ?? {})[0];
    if (premier) formulaire.current?.elements.namedItem(premier)?.focus();
  }, [etat]);

  if (etat.ok) {
    return (
      <div className={evenements.carte} role="status">
        <p className={styles.libelle}>
          {etat.emailEnvoye
            ? `Invitation envoyée à ${etat.prenom}.`
            : `${etat.prenom} est dans l'équipe, mais l'email n'est pas parti.`}
        </p>
        <p className={styles.aide}>
          {etat.emailEnvoye
            ? `Un email vient de partir à ${etat.email}. Il suffit d'ouvrir le lien et de choisir un mot de passe. S'il n'arrive pas, il est peut-être dans les courriers indésirables.`
            : "Sur la page Équipe, utilisez « Renvoyer l'invitation » dans un moment."}
        </p>
        <div className={styles.boutons}>
          <button type="button" className="bouton" onClick={recommencer}>
            Inviter quelqu&apos;un d&apos;autre
          </button>
          <Link href="/admin/equipe" prefetch={false} className="bouton bouton-secondaire">
            Retour à l&apos;équipe
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form ref={formulaire} className={`${articles.editeur} ${evenements.formulaire}`} onSubmit={soumettre} noValidate>
      <section className={articles.bloc} aria-labelledby="titre-personne">
        <h2 id="titre-personne" className="annotation annotation-section">
          <span className="numero">01</span> La personne
        </h2>

        <Champ
          nom="email"
          libelle="Email"
          erreur={erreurs.email}
          aide="L'invitation part à cette adresse. Elle servira ensuite à se connecter."
        >
          <input id="email" name="email" type="email" maxLength={254} autoComplete="off" autoCapitalize="none" required />
        </Champ>
        <div className={evenements.deuxColonnes}>
          <Champ nom="prenom" libelle="Prénom" erreur={erreurs.prenom}>
            <input id="prenom" name="prenom" type="text" maxLength={100} autoComplete="off" required />
          </Champ>
          <Champ nom="nom" libelle="Nom" erreur={erreurs.nom}>
            <input id="nom" name="nom" type="text" maxLength={100} autoComplete="off" required />
          </Champ>
        </div>
        <Champ nom="tel" libelle="Téléphone" facultatif erreur={erreurs.tel}>
          <input id="tel" name="tel" type="tel" maxLength={30} autoComplete="off" />
        </Champ>
      </section>

      <section className={articles.bloc} aria-labelledby="titre-place">
        <h2 id="titre-place" className="annotation annotation-section">
          <span className="numero">02</span> Sa place dans l&apos;équipe
        </h2>
        <Champ nom="departement" libelle="Département" erreur={erreurs.departement}>
          <select id="departement" name="departement" defaultValue="" required>
            <option value="" disabled>
              Choisir…
            </option>
            {departements.map((d) => (
              <option key={d.id_departement} value={d.id_departement}>
                {d.nom}
              </option>
            ))}
          </select>
        </Champ>
      </section>

      <section className={articles.bloc} aria-labelledby="titre-etudes">
        <h2 id="titre-etudes" className="annotation annotation-section">
          <span className="numero">03</span> Ses études
        </h2>
        <Champ nom="etablissement" libelle="Établissement" erreur={erreurs.etablissement}>
          <select
            id="etablissement"
            name="etablissement"
            value={etablissement}
            onChange={(evenement) => setEtablissement(evenement.target.value)}
            required
          >
            <option value="" disabled>
              Choisir…
            </option>
            {ETABLISSEMENTS.map((nom) => (
              <option key={nom}>{nom}</option>
            ))}
          </select>
        </Champ>
        {etablissement === AUTRE && (
          <Champ nom="etablissement_autre" libelle="Lequel ?" erreur={erreurs.etablissement_autre}>
            <input id="etablissement_autre" name="etablissement_autre" type="text" maxLength={150} required />
          </Champ>
        )}
        <div className={evenements.deuxColonnes}>
          <Champ nom="filiere" libelle="Filière" erreur={erreurs.filiere}>
            <input id="filiere" name="filiere" type="text" maxLength={150} list="filieres" autoComplete="off" required />
          </Champ>
          <datalist id="filieres">
            {FILIERES.map((nom) => (
              <option key={nom} value={nom} />
            ))}
          </datalist>
          <Champ nom="annee" libelle="Année d'études" erreur={erreurs.annee}>
            <select id="annee" name="annee" defaultValue="" required>
              <option value="" disabled>
                Choisir…
              </option>
              {NIVEAUX.map((groupe) => (
                <optgroup key={groupe.cycle} label={groupe.cycle}>
                  {groupe.niveaux.map((niveau) => (
                    <option key={niveau}>{niveau}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </Champ>
        </div>
      </section>

      <div className={articles.barreActions}>
        <p className={articles.message} role="alert">
          {etat.message}
        </p>
        <div className={articles.actions}>
          <button type="submit" className="bouton" disabled={enCours}>
            {enCours ? "Envoi…" : "Envoyer l'invitation"}
          </button>
        </div>
      </div>
    </form>
  );
}
