"use client";

import { enregistrerIdee } from "@/actions/sorties";
import { Champ } from "@/components/admin/FormulaireArticle";
import articles from "@/components/admin/Articles.module.css";
import Formulaire from "./Formulaire";

// Boîte à idées : proposer une sortie, ou modifier sa propre idée.
export default function FormulaireIdee({ idee = null }) {
  return (
    <Formulaire
      action={enregistrerIdee}
      id={idee?.id_sortie}
      versPage={`/admin/sorties?etat=${idee ? "idee-modifiee" : "idee-ajoutee"}#idees`}
      bouton={idee ? "Enregistrer" : "Proposer mon idée"}
    >
      {(erreurs) => (
        <div className={articles.bloc}>
          <Champ nom="titre" libelle="Votre idée" erreur={erreurs.titre}>
            <input
              id="titre"
              name="titre"
              type="text"
              className={articles.champTitre}
              maxLength={120}
              defaultValue={idee?.titre ?? ""}
              placeholder="Escape game, plage, café jeux…"
            />
          </Champ>
          <Champ
            nom="description"
            libelle="En quelques mots"
            facultatif
            erreur={erreurs.description}
            aide="Où, avec qui, pourquoi ça plairait à l'équipe."
          >
            <textarea
              id="description"
              name="description"
              rows={4}
              maxLength={1000}
              defaultValue={idee?.description ?? ""}
            />
          </Champ>
          <Champ
            nom="cout_estime"
            libelle="Coût estimé par personne, en dinars"
            facultatif
            erreur={erreurs.cout_estime}
            aide="Une idée du prix suffit. Écrivez 0 si c'est gratuit."
          >
            <input
              id="cout_estime"
              name="cout_estime"
              type="text"
              inputMode="numeric"
              maxLength={12}
              defaultValue={idee?.cout_estime ?? ""}
            />
          </Champ>
        </div>
      )}
    </Formulaire>
  );
}
