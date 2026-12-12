import { Suspense } from "react";
import Link from "next/link";
import { agirSurSortie, refaire, supprimer } from "@/actions/sorties";
import { aujourdhui, dateLongue, horaire } from "@/lib/dates";
import {
  A_REFAIRE,
  RAPPEL_COUT,
  RAPPEL_PHOTO,
  STATUTS_SORTIE,
  TONS_SORTIE,
  TON_BILAN,
  bilanAFaire,
  bilanVide,
  dinars,
} from "@/lib/sorties";
import CadreSortie, { EnteteSortie } from "@/components/sorties/CadreSortie";
import FormulaireIdee from "@/components/sorties/FormulaireIdee";
import FormulaireConfirme from "@/components/admin/FormulaireConfirme";
import articles from "@/components/admin/Articles.module.css";
import styles from "@/components/sorties/Sorties.module.css";
import pageStyles from "../../admin.module.css";

export const metadata = {
  title: "Fiche de sortie — Espace équipe",
};

const NOTIFICATIONS = {
  creee: { texte: "La fiche est créée." },
  planifiee: { texte: "L'idée devient une sortie prévue. Pensez à annoncer le coût dès le premier message." },
  enregistree: { texte: "La fiche est enregistrée." },
  bilan: { texte: "Merci, le bilan est enregistré." },
  faite: { texte: "La sortie est marquée comme faite. Il reste le bilan." },
  annuler: { texte: "La sortie est annulée." },
  prevue: { texte: "La sortie est de nouveau prévue." },
  droits: { texte: "Vos droits ne permettent pas cette action.", erreur: true },
  saisie: { texte: "Ce changement n'est pas possible : vérifiez la date de la fiche.", erreur: true },
  regle: { texte: "Ce changement n'est pas possible pour cette sortie.", erreur: true },
  echec: { texte: "L'action a échoué. Réessayez dans un instant.", erreur: true },
};

// Une idée : son auteur la modifie. Une fiche : « Avant », « Après » et les
// actions de ceux qui organisent.
export default function PageSortie({ params, searchParams }) {
  return (
    <div className={`conteneur ${pageStyles.page}`}>
      <Suspense fallback={<p className={pageStyles.chargement}>Chargement…</p>}>
        <CadreSortie params={params}>
          {(contexte) =>
            contexte.sortie.statut === "IDEE" ? (
              <Idee {...contexte} />
            ) : (
              <Fiche {...contexte} searchParams={searchParams} />
            )
          }
        </CadreSortie>
      </Suspense>
    </div>
  );
}

function Idee({ sortie, droits }) {
  return (
    <>
      <EnteteSortie titre={droits.modifierIdee ? "Modifier votre idée" : sortie.titre} />
      {droits.modifierIdee ? (
        <FormulaireIdee idee={sortie} />
      ) : (
        <div className={styles.carte}>
          <p className={styles.texte}>{sortie.description ?? "Pas de description."}</p>
          <p className={articles.infosLigne}>
            {sortie.cout_estime !== null && <span>Coût estimé : {dinars(sortie.cout_estime)}</span>}
            <span>Proposée par {sortie.auteur ?? "un ancien membre"}</span>
          </p>
          {droits.planifier && (
            <div className={styles.actions}>
              <Link prefetch={false} href={`/admin/sorties/${sortie.id_sortie}/modifier`} className={styles.forte}>
                Planifier
              </Link>
            </div>
          )}
        </div>
      )}
    </>
  );
}

async function Fiche({ sortie, droits, searchParams }) {
  const notification = NOTIFICATIONS[(await searchParams).etat];
  const jour = aujourdhui(new Date());
  const passee = Boolean(sortie.date_sortie) && sortie.date_sortie <= jour;
  const adresse = `/admin/sorties/${sortie.id_sortie}`;

  return (
    <>
      <EnteteSortie titre={sortie.titre}>
        <p className={articles.infosLigne}>
          <span className={articles.statut} data-statut={TONS_SORTIE[sortie.statut]}>
            {STATUTS_SORTIE[sortie.statut]}
          </span>
          {bilanAFaire(sortie, jour) && (
            <span className={articles.statut} data-statut={TON_BILAN}>
              Bilan à faire
            </span>
          )}
        </p>
        {sortie.description && <p className={styles.texte}>{sortie.description}</p>}
      </EnteteSortie>

      {notification && (
        <p className={`${articles.notification} ${notification.erreur ? articles.notificationErreur : ""}`} role="status">
          {notification.texte}
        </p>
      )}

      <Actions sortie={sortie} droits={droits} passee={passee} adresse={adresse} />

      <div className={styles.fiche}>
        <section className={styles.carte} aria-labelledby="titre-avant">
          <h2 id="titre-avant" className={styles.titreCarte}>
            Avant la sortie
          </h2>
          <Details
            lignes={[
              ["Date", sortie.date_sortie ? dateLongue(sortie.date_sortie) : "À fixer"],
              ["Rendez-vous", horaire(sortie.heure_rdv)],
              ["Fin", horaire(sortie.heure_fin)],
              ["Lieu", sortie.lieu],
              ["Réservation", sortie.reservation === null ? null : sortie.reservation ? "Nécessaire" : "Pas nécessaire"],
              ["Coût", sortie.cout_personne === null ? null : `${dinars(sortie.cout_personne)}${sortie.cout_personne ? " par personne" : ""}`],
              ["Compris", sortie.compris],
              ["Trajet aller", sortie.trajet_aller],
              ["Trajet retour", sortie.trajet_retour],
              ["Plan B", sortie.plan_b],
              ["Référent", sortie.referent],
            ]}
          />
          {sortie.statut === "PREVUE" && (
            <p className={styles.rappel}>
              <strong>Rappel</strong> {RAPPEL_COUT} {RAPPEL_PHOTO}
            </p>
          )}
        </section>

        <section className={styles.carte} aria-labelledby="titre-apres">
          <h2 id="titre-apres" className={styles.titreCarte}>
            Après la sortie
          </h2>
          {bilanVide(sortie) ? (
            <p className={styles.vide}>
              {sortie.statut === "ANNULEE"
                ? "La sortie n'a pas eu lieu."
                : passee
                  ? "Le bilan n'est pas encore rempli."
                  : "Le bilan se remplit dans les deux jours qui suivent."}
            </p>
          ) : (
            <Details
              lignes={[
                ["Présents", sortie.presents],
                ["Coût réel", sortie.cout_reel === null ? null : `${dinars(sortie.cout_reel)}${sortie.cout_reel ? " par personne" : ""}`],
                ["Ce qui a marché", sortie.a_marche],
                ["Ce qui a coincé", sortie.a_coince],
                [
                  "À refaire ?",
                  sortie.a_refaire && [A_REFAIRE[sortie.a_refaire], sortie.a_refaire_precision].filter(Boolean).join(" "),
                ],
                [
                  "Photos",
                  sortie.lien_photos && (
                    <a key="photos" href={sortie.lien_photos} target="_blank" rel="noopener noreferrer">
                      Ouvrir les photos <span aria-hidden="true">↗</span>
                    </a>
                  ),
                ],
              ]}
            />
          )}
        </section>
      </div>
    </>
  );
}

function Details({ lignes }) {
  return (
    <dl className={styles.details}>
      {lignes.map(([libelle, valeur]) => (
        <div key={libelle}>
          <dt>{libelle}</dt>
          <dd>{valeur ?? <span className={styles.manque}>Non précisé</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

// Les boutons utiles maintenant, le plus important d'abord.
function Actions({ sortie, droits, passee, adresse }) {
  const prevue = sortie.statut === "PREVUE";
  const faite = sortie.statut === "FAITE";
  const operation = (nom, libelle) => (
    <form action={agirSurSortie}>
      <input type="hidden" name="id" value={sortie.id_sortie} />
      <button type="submit" name="operation" value={nom}>
        {libelle}
      </button>
    </form>
  );

  return (
    <div className={`${styles.actions} ${styles.actionsFiche}`}>
      {droits.organiser && (
        <>
          {sortie.statut !== "ANNULEE" && passee && (
            <Link prefetch={false} href={`${adresse}/bilan`} className={bilanVide(sortie) ? styles.forte : undefined}>
              {bilanVide(sortie) ? "Remplir le bilan" : "Modifier le bilan"}
            </Link>
          )}
          {!prevue && (
            <form action={refaire}>
              <input type="hidden" name="id" value={sortie.id_sortie} />
              <button type="submit" className={faite && bilanVide(sortie) ? undefined : styles.forte}>
                Refaire cette sortie
              </button>
            </form>
          )}
          <Link prefetch={false} href={`${adresse}/modifier`} className={prevue && !passee ? styles.forte : undefined}>
            Modifier la fiche
          </Link>
          {prevue && passee && operation("faite", "Marquer comme faite")}
        </>
      )}
      <Link prefetch={false} href={`${adresse}/imprimer`}>
        Imprimer
      </Link>
      {droits.organiser && (
        <>
          {prevue && (
            <FormulaireConfirme action={agirSurSortie} message={`Annuler la sortie « ${sortie.titre} » ?`}>
              <input type="hidden" name="id" value={sortie.id_sortie} />
              <input type="hidden" name="operation" value="annuler" />
              <button type="submit">Annuler la sortie</button>
            </FormulaireConfirme>
          )}
          {!prevue && operation("prevue", "Remettre à « prévue »")}
        </>
      )}
      {droits.supprimer && (
        <FormulaireConfirme
          action={supprimer}
          message={`Supprimer définitivement la fiche « ${sortie.titre} » et son bilan ? Cette action ne s'annule pas.`}
        >
          <input type="hidden" name="id" value={sortie.id_sortie} />
          <button type="submit" className={styles.danger}>
            Supprimer
          </button>
        </FormulaireConfirme>
      )}
    </div>
  );
}
