"use client";

import { enregistrerAvant } from "@/actions/sorties";
import { Champ } from "@/components/admin/FormulaireArticle";
import articles from "@/components/admin/Articles.module.css";
import evenements from "@/components/admin/Evenements.module.css";
import { RAPPEL_COUT, RAPPEL_PHOTO } from "@/lib/sorties";
import Formulaire from "./Formulaire";
import styles from "./Sorties.module.css";

// Partie « Avant » de la fiche, dans l'ordre du modèle papier.
//   sortie   : null pour une nouvelle fiche
//   membres  : le Noyau, pour choisir le référent [{ id, nom }]
// Une idée passée à ce formulaire devient une fiche prévue (« planifier »).
export default function FormulaireAvant({ sortie = null, membres }) {
  const idee = sortie?.statut === "IDEE";
  const texteCourt = (nom, libelle, { aide, exemple, max = 300, erreurs }) => (
    <Champ nom={nom} libelle={libelle} facultatif aide={aide} erreur={erreurs[nom]}>
      <input
        id={nom}
        name={nom}
        type="text"
        maxLength={max}
        defaultValue={sortie?.[nom] ?? ""}
        placeholder={exemple}
      />
    </Champ>
  );

  return (
    <Formulaire
      action={enregistrerAvant}
      id={sortie?.id_sortie}
      versPage={`/admin/sorties/:id?etat=${idee ? "planifiee" : sortie ? "enregistree" : "creee"}`}
      bouton={idee ? "Planifier cette sortie" : sortie ? "Enregistrer" : "Créer la fiche"}
    >
      {(erreurs) => (
        <>
          {idee && <input type="hidden" name="planifier" value="oui" />}

          <section className={articles.bloc} aria-labelledby="titre-quoi">
            <h2 id="titre-quoi" className="annotation annotation-section">
              <span className="numero">01</span> Quoi et quand
            </h2>
            <Champ nom="titre" libelle="Activité" erreur={erreurs.titre}>
              <input
                id="titre"
                name="titre"
                type="text"
                className={articles.champTitre}
                maxLength={120}
                defaultValue={sortie?.titre ?? ""}
              />
            </Champ>
            <Champ
              nom="date_sortie"
              libelle="Date"
              facultatif
              erreur={erreurs.date_sortie}
              aide="Laissez vide tant que la date n'est pas fixée."
            >
              <input id="date_sortie" name="date_sortie" type="date" defaultValue={sortie?.date_sortie ?? ""} />
            </Champ>
            <div className={styles.heures}>
              <Champ nom="heure_rdv" libelle="Rendez-vous" erreur={erreurs.heure_rdv}>
                <input id="heure_rdv" name="heure_rdv" type="time" defaultValue={sortie?.heure_rdv?.slice(0, 5) ?? ""} />
              </Champ>
              <Champ nom="heure_fin" libelle="Fin" erreur={erreurs.heure_fin}>
                <input id="heure_fin" name="heure_fin" type="time" defaultValue={sortie?.heure_fin?.slice(0, 5) ?? ""} />
              </Champ>
            </div>
          </section>

          <section className={articles.bloc} aria-labelledby="titre-ou">
            <h2 id="titre-ou" className="annotation annotation-section">
              <span className="numero">02</span> Où et combien
            </h2>
            {texteCourt("lieu", "Lieu", { max: 200, erreurs })}
            <Choix
              nom="reservation"
              titre="Réservation nécessaire ?"
              valeur={sortie?.reservation === true ? "oui" : sortie?.reservation === false ? "non" : ""}
              choix={{ oui: "Oui", non: "Non" }}
            />
            <div className={evenements.deuxColonnes}>
              <Champ
                nom="cout_personne"
                libelle="Coût par personne, en dinars"
                facultatif
                erreur={erreurs.cout_personne}
                aide="Écrivez 0 si c'est gratuit."
              >
                <input
                  id="cout_personne"
                  name="cout_personne"
                  type="text"
                  inputMode="numeric"
                  maxLength={12}
                  defaultValue={sortie?.cout_personne ?? (idee ? (sortie.cout_estime ?? "") : "")}
                />
              </Champ>
              {texteCourt("compris", "Ce qui est compris", { exemple: "Entrée et une boisson", erreurs })}
            </div>
            <p className={styles.rappel}>
              <strong>Rappel</strong> {RAPPEL_COUT}
            </p>
          </section>

          <section className={articles.bloc} aria-labelledby="titre-comment">
            <h2 id="titre-comment" className="annotation annotation-section">
              <span className="numero">03</span> Comment
            </h2>
            <div className={evenements.deuxColonnes}>
              {texteCourt("trajet_aller", "Trajet aller", { exemple: "Bus, départ du campus à 16 h", erreurs })}
              {texteCourt("trajet_retour", "Trajet retour", { erreurs })}
            </div>
            {texteCourt("plan_b", "Plan B", { aide: "S'il pleut, ou si le lieu est fermé.", erreurs })}
            <Champ
              nom="id_referent"
              libelle="Référent le jour J"
              facultatif
              erreur={erreurs.id_referent}
              aide="La personne à appeler ce jour-là."
            >
              <select id="id_referent" name="id_referent" defaultValue={sortie?.id_referent ?? ""}>
                <option value="">À choisir</option>
                {membres.map((membre) => (
                  <option key={membre.id} value={membre.id}>
                    {membre.nom}
                  </option>
                ))}
              </select>
            </Champ>
            <p className={styles.rappel}>
              <strong>Rappel</strong> {RAPPEL_PHOTO}
            </p>
          </section>
        </>
      )}
    </Formulaire>
  );
}

// Une question à réponse unique, en gros boutons pour le pouce.
export function Choix({ nom, titre, valeur, choix }) {
  return (
    <fieldset className={styles.choix}>
      <legend>{titre}</legend>
      <div>
        {Object.entries(choix).map(([code, libelle]) => (
          <label key={code}>
            <input type="radio" name={nom} value={code} defaultChecked={valeur === code} />
            <span>{libelle}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
