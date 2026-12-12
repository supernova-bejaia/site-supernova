"use client";

import { enregistrerApres } from "@/actions/sorties";
import { Champ } from "@/components/admin/FormulaireArticle";
import articles from "@/components/admin/Articles.module.css";
import { A_REFAIRE } from "@/lib/sorties";
import Formulaire from "./Formulaire";
import { Choix } from "./FormulaireAvant";
import styles from "./Sorties.module.css";

// Partie « Après » de la fiche : le bilan, dans les deux jours. Aucune
// réponse n'est obligatoire ; l'enregistrer marque la sortie comme faite.
export default function FormulaireApres({ sortie }) {
  return (
    <Formulaire
      action={enregistrerApres}
      id={sortie.id_sortie}
      versPage="/admin/sorties/:id?etat=bilan"
      bouton="Enregistrer le bilan"
    >
      {(erreurs) => (
        <div className={articles.bloc}>
          <div className={styles.heures}>
            <Champ nom="presents" libelle="Présents" erreur={erreurs.presents}>
              <input
                id="presents"
                name="presents"
                type="text"
                inputMode="numeric"
                maxLength={5}
                defaultValue={sortie.presents ?? ""}
              />
            </Champ>
            <Champ nom="cout_reel" libelle="Coût réel (DA)" erreur={erreurs.cout_reel}>
              <input
                id="cout_reel"
                name="cout_reel"
                type="text"
                inputMode="numeric"
                maxLength={12}
                defaultValue={sortie.cout_reel ?? ""}
              />
            </Champ>
          </div>
          <Champ nom="a_marche" libelle="Ce qui a marché" erreur={erreurs.a_marche}>
            <textarea id="a_marche" name="a_marche" rows={3} maxLength={1000} defaultValue={sortie.a_marche ?? ""} />
          </Champ>
          <Champ nom="a_coince" libelle="Ce qui a coincé" erreur={erreurs.a_coince}>
            <textarea id="a_coince" name="a_coince" rows={3} maxLength={1000} defaultValue={sortie.a_coince ?? ""} />
          </Champ>
          <div className={styles.refaire}>
            <Choix nom="a_refaire" titre="À refaire ?" valeur={sortie.a_refaire ?? ""} choix={A_REFAIRE} />
            {/* Visible seulement avec « Oui, mais… » (Sorties.module.css). */}
            <div className={styles.precision}>
              <Champ nom="a_refaire_precision" libelle="Mais…" erreur={erreurs.a_refaire_precision}>
                <input
                  id="a_refaire_precision"
                  name="a_refaire_precision"
                  type="text"
                  maxLength={200}
                  defaultValue={sortie.a_refaire_precision ?? ""}
                  placeholder="en semaine, avec moins de monde…"
                />
              </Champ>
            </div>
          </div>
          <Champ
            nom="lien_photos"
            libelle="Lien des photos"
            facultatif
            erreur={erreurs.lien_photos}
            aide="Le dossier partagé où elles sont rangées (Drive, Google Photos…)."
          >
            <input
              id="lien_photos"
              name="lien_photos"
              type="url"
              maxLength={2000}
              defaultValue={sortie.lien_photos ?? ""}
              placeholder="https://"
            />
          </Champ>
        </div>
      )}
    </Formulaire>
  );
}
