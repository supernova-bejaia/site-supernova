"use client";

import { useActionState, useState, useTransition } from "react";
import {
  afficherCoordonnees,
  changerDepartement,
  modifierCoordonneesPersonne,
  nommerResponsable,
  retirerFonction,
} from "@/actions/equipe";
import styles from "./Equipe.module.css";

// Actions de la direction sur la fiche d'un membre. Chacune reste repliée
// jusqu'à ce qu'on la demande : la fiche reste légère, et une opération
// importante (retrait, nomination) demande toujours une confirmation.

// ---------- Coordonnées, affichées à la demande ----------
// La direction peut aussi les modifier (« Modifier les coordonnées ») :
// c'est le seul endroit où l'email et le téléphone d'une fiche changent.
export function Coordonnees({ idPersonne }) {
  const [etat, setEtat] = useState(null);
  const [enCours, demarrer] = useTransition();
  const [edition, setEdition] = useState(false);

  if (etat?.ok && edition) {
    return (
      <ModifierCoordonnees
        idPersonne={idPersonne}
        coordonnees={etat.coordonnees}
        onFin={(nouvelles) => {
          if (nouvelles) setEtat({ ok: true, coordonnees: nouvelles, enregistre: true });
          setEdition(false);
        }}
      />
    );
  }

  if (etat?.ok) {
    const { email, tel } = etat.coordonnees;
    const numero = tel ? tel.replace(/[^\d+]/g, "") : "";
    return (
      <div className={styles.action}>
        <div className={styles.coordonnees}>
          {tel ? (
            <a href={`tel:${numero}`} className={styles.boutonCoordonnee}>
              <span className={styles.typeCoordonnee}>Appeler</span>
              <span>{tel}</span>
            </a>
          ) : (
            <p className={styles.aide}>Pas de téléphone enregistré.</p>
          )}
          {email ? (
            <a href={`mailto:${email}`} className={styles.boutonCoordonnee}>
              <span className={styles.typeCoordonnee}>Écrire</span>
              <span>{email}</span>
            </a>
          ) : (
            <p className={styles.aide}>Pas d&apos;email enregistré.</p>
          )}
        </div>
        {etat.enregistre && (
          <p className={styles.aide} role="status">
            Coordonnées enregistrées.
          </p>
        )}
        <button type="button" className={styles.boutonDiscret} onClick={() => setEdition(true)}>
          Modifier les coordonnées
        </button>
      </div>
    );
  }

  return (
    <div className={styles.action}>
      <button
        type="button"
        className={styles.boutonDiscret}
        disabled={enCours}
        onClick={() => demarrer(async () => setEtat(await afficherCoordonnees(idPersonne)))}
      >
        {enCours ? "Chargement…" : "Afficher les coordonnées"}
      </button>
      {etat?.message && (
        <p className={styles.message} role="alert">
          {etat.message}
        </p>
      )}
    </div>
  );
}

function ModifierCoordonnees({ idPersonne, coordonnees, onFin }) {
  const [etat, envoyer, enCours] = useActionState(async (precedent, formData) => {
    const resultat = await modifierCoordonneesPersonne(precedent, formData);
    if (resultat.ok) onFin(resultat.coordonnees);
    return resultat;
  }, { message: "" });

  return (
    <form action={envoyer} className={styles.confirmation}>
      <input type="hidden" name="id_personne" value={idPersonne} />
      <label className={styles.libelle} htmlFor={`email-${idPersonne}`}>
        Email
      </label>
      <input
        id={`email-${idPersonne}`}
        name="email"
        type="email"
        required
        maxLength={254}
        autoComplete="off"
        defaultValue={coordonnees.email ?? ""}
        className={styles.select}
      />
      <label className={styles.libelle} htmlFor={`tel-${idPersonne}`}>
        Téléphone <span className={styles.aide}>(facultatif)</span>
      </label>
      <input
        id={`tel-${idPersonne}`}
        name="tel"
        type="tel"
        maxLength={30}
        autoComplete="off"
        defaultValue={coordonnees.tel ?? ""}
        className={styles.select}
      />
      <p className={styles.aide}>
        L&apos;email de la fiche sert à joindre la personne ; il ne change pas l&apos;email de connexion d&apos;un
        compte.
      </p>
      {etat?.message && (
        <p className={styles.message} role="alert">
          {etat.message}
        </p>
      )}
      <div className={styles.boutons}>
        <button type="submit" className="bouton" disabled={enCours}>
          {enCours ? "Enregistrement…" : "Enregistrer"}
        </button>
        <button type="button" className={styles.boutonDiscret} onClick={() => onFin(null)}>
          Annuler
        </button>
      </div>
    </form>
  );
}

// ---------- Département ----------
//   headOf : la personne est Head of de ce département ; elle y reste tant
//            qu'elle l'est (la base le vérifie aussi).
export function ChangerDepartement({ idAdhesion, idDepartement, nomDepartement, headOf, departements }) {
  const [etat, envoyer, enCours] = useActionState(changerDepartement, { message: "" });
  const [choix, setChoix] = useState(idDepartement ?? "");
  const [retrait, setRetrait] = useState(false);

  if (headOf) {
    return (
      <div className={styles.elementTexte}>
        <strong>{nomDepartement}</strong>
        <span className={styles.aide}>
          Head of de ce département : pour l&apos;en retirer, retirez d&apos;abord sa fonction ou nommez un autre Head of.
        </span>
      </div>
    );
  }

  // Retrait du département, avec confirmation.
  if (retrait) {
    return (
      <form action={envoyer} className={styles.confirmation}>
        <input type="hidden" name="id_adhesion" value={idAdhesion} />
        <input type="hidden" name="id_departement" value="" />
        <p className={styles.libelle}>Retirer du département {nomDepartement} ?</p>
        <p className={styles.aide}>La personne reste membre du Noyau, sans département.</p>
        {etat?.message && (
          <p className={styles.message} role="alert">
            {etat.message}
          </p>
        )}
        <div className={styles.boutons}>
          <button type="submit" className="bouton" disabled={enCours}>
            {enCours ? "Retrait…" : "Confirmer le retrait"}
          </button>
          <button type="button" className={styles.boutonDiscret} onClick={() => setRetrait(false)}>
            Annuler
          </button>
        </div>
      </form>
    );
  }

  return (
    <form action={envoyer} className={styles.ligneAction}>
      <input type="hidden" name="id_adhesion" value={idAdhesion} />
      <label className={styles.libelle} htmlFor="id_departement">
        Affecter au département
      </label>
      <select
        id="id_departement"
        name="id_departement"
        value={choix}
        onChange={(evenement) => setChoix(evenement.target.value)}
        className={styles.select}
      >
        <option value="">Aucun département</option>
        {departements.map((d) => (
          <option key={d.id_departement} value={d.id_departement}>
            {d.nom}
          </option>
        ))}
      </select>
      {choix !== (idDepartement ?? "") && (
        <button type="submit" className="bouton" disabled={enCours}>
          {enCours ? "…" : "Enregistrer"}
        </button>
      )}
      {idDepartement && choix === idDepartement && (
        <button type="button" className={styles.boutonDiscret} onClick={() => setRetrait(true)}>
          Retirer du département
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

// ---------- Retirer une fonction ----------
export function RetirerFonction({ idOccupation, libelle }) {
  const [ouvert, setOuvert] = useState(false);
  const [etat, envoyer, enCours] = useActionState(retirerFonction, { message: "" });

  if (!ouvert) {
    return (
      <button type="button" className={styles.boutonDiscret} onClick={() => setOuvert(true)}>
        Retirer
      </button>
    );
  }

  return (
    <form action={envoyer} className={styles.confirmation}>
      <input type="hidden" name="id_occupation" value={idOccupation} />
      <label htmlFor={`motif-${idOccupation}`} className={styles.libelle}>
        Motif du retrait de « {libelle} »
      </label>
      <textarea
        id={`motif-${idOccupation}`}
        name="motif"
        rows={2}
        maxLength={300}
        required
        placeholder="Ex. : à sa demande ; engagements non tenus à plusieurs reprises…"
        className={styles.zoneTexte}
      />
      <p className={styles.aide}>La personne est informée du motif. Le retrait est enregistré dans l&apos;historique.</p>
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

// ---------- Attribuer une fonction ----------
//   fonctions    : fonctions attribuables par le compte connecté
//                  [{ code, libelle, par_departement }]
//   departements : départements actifs
//   titulaires   : « CODE:id_departement » → nom du titulaire actuel
export function AttribuerFonction({ idPersonne, fonctions, departements, titulaires }) {
  const [ouvert, setOuvert] = useState(false);
  const [code, setCode] = useState("");
  const [idDepartement, setIdDepartement] = useState("");
  const [etat, envoyer, enCours] = useActionState(nommerResponsable, { message: "" });

  if (!ouvert) {
    return (
      <button type="button" className={styles.boutonDiscret} onClick={() => setOuvert(true)}>
        + Attribuer une fonction…
      </button>
    );
  }

  const fonction = fonctions.find((f) => f.code === code);
  const parDepartement = Boolean(fonction?.par_departement);
  const pret = fonction && (!parDepartement || idDepartement);
  const actuel = pret ? titulaires[`${code}:${parDepartement ? idDepartement : ""}`] : null;

  return (
    <form action={envoyer} className={styles.confirmation}>
      <input type="hidden" name="id_personne" value={idPersonne} />
      <input type="hidden" name="par_departement" value={parDepartement ? "oui" : "non"} />

      <label htmlFor="attribution-fonction" className={styles.libelle}>
        Fonction
      </label>
      <select
        id="attribution-fonction"
        name="code_fonction"
        value={code}
        onChange={(evenement) => setCode(evenement.target.value)}
        required
        className={styles.select}
      >
        <option value="" disabled>
          Choisir…
        </option>
        {fonctions.map((f) => (
          <option key={f.code} value={f.code}>
            {f.libelle}
          </option>
        ))}
      </select>

      {parDepartement && (
        <>
          <label htmlFor="attribution-departement" className={styles.libelle}>
            Département
          </label>
          <select
            id="attribution-departement"
            name="id_departement"
            value={idDepartement}
            onChange={(evenement) => setIdDepartement(evenement.target.value)}
            required
            className={styles.select}
          >
            <option value="" disabled>
              Choisir…
            </option>
            {departements.map((d) => (
              <option key={d.id_departement} value={d.id_departement}>
                {d.nom}
                {titulaires[`${code}:${d.id_departement}`] ? ` (actuellement : ${titulaires[`${code}:${d.id_departement}`]})` : ""}
              </option>
            ))}
          </select>
        </>
      )}

      {actuel && (
        <p className={styles.aide}>
          {actuel} occupe cette fonction aujourd&apos;hui : elle ou il la quittera (passation).
        </p>
      )}
      {etat?.message && (
        <p className={styles.message} role="alert">
          {etat.message}
        </p>
      )}
      <div className={styles.boutons}>
        <button type="submit" className="bouton" disabled={enCours || !pret}>
          {enCours ? "Nomination…" : "Confirmer la nomination"}
        </button>
        <button type="button" className={styles.boutonDiscret} onClick={() => setOuvert(false)}>
          Annuler
        </button>
      </div>
    </form>
  );
}
