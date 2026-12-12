import { Suspense } from "react";
import Link from "next/link";
import { verifierAccesAdmin } from "@/lib/acces-admin";
import { dateLongue, horaire } from "@/lib/dates";
import { droitsSortie } from "@/lib/droits";
import { STATUTS_SORTIE, TONS_SORTIE, TON_BILAN, dinars } from "@/lib/sorties";
import { lireOrganisateur, listerSorties } from "@/services/sorties";
import { agirSurSortie, supprimer } from "@/actions/sorties";
import FormulaireConfirme from "@/components/admin/FormulaireConfirme";
import articles from "@/components/admin/Articles.module.css";
import styles from "@/components/sorties/Sorties.module.css";
import pageStyles from "../admin.module.css";

export const metadata = {
  title: "Sorties — Espace équipe",
};

const NOTIFICATIONS = {
  "idee-ajoutee": { texte: "Merci, votre idée est dans la boîte." },
  "idee-modifiee": { texte: "Votre idée est modifiée." },
  archiver: { texte: "L'idée est archivée. Elle reste en bas de la boîte à idées." },
  ressortir: { texte: "L'idée est de retour dans la boîte." },
  supprimee: { texte: "C'est supprimé." },
  droits: { texte: "Vos droits ne permettent pas cette action.", erreur: true },
  echec: { texte: "L'action a échoué. Réessayez dans un instant.", erreur: true },
};

// Les sorties de l'équipe : ce qui arrive, la boîte à idées, ce qui est
// passé. Toute l'équipe lit et propose ; l'équipe Membership et la
// direction organisent. Rien ici n'est public.
export default function PageSorties({ searchParams }) {
  return (
    <div className={`conteneur ${pageStyles.page}`}>
      <Suspense fallback={<p className={pageStyles.chargement}>Chargement des sorties…</p>}>
        <Sorties searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Sorties({ searchParams }) {
  const { supabase, niveau } = await verifierAccesAdmin();
  const notification = NOTIFICATIONS[(await searchParams).etat];

  let sorties;
  let compte;
  try {
    const [liste, organisateur] = await Promise.all([listerSorties(supabase), lireOrganisateur(supabase)]);
    sorties = liste;
    compte = { niveau, ...organisateur };
  } catch (erreur) {
    console.error("Liste des sorties indisponible :", erreur.message);
    return (
      <>
        <Entete />
        <p className={pageStyles.erreur} role="alert">
          Les sorties n&apos;ont pas pu être chargées. Rechargez la page dans un instant.
        </p>
      </>
    );
  }

  return (
    <>
      <Entete organise={compte.organise} />

      {notification && (
        <p className={`${articles.notification} ${notification.erreur ? articles.notificationErreur : ""}`} role="status">
          {notification.texte}
        </p>
      )}

      <section className={styles.section} aria-labelledby="titre-a-venir">
        <h2 id="titre-a-venir" className="annotation annotation-section">
          À venir
        </h2>
        {sorties.aVenir.length ? (
          <ul className={articles.liste}>
            {sorties.aVenir.map((sortie) => (
              <Fiche key={sortie.id_sortie} sortie={sortie} />
            ))}
          </ul>
        ) : (
          <p className={styles.vide}>
            Aucune sortie prévue.{" "}
            {compte.organise ? "Planifiez une idée, ou créez une fiche." : "Proposez une idée : elle servira peut-être à la prochaine."}
          </p>
        )}
      </section>

      <section id="idees" className={styles.section} aria-labelledby="titre-idees">
        <div className={styles.enteteSection}>
          <h2 id="titre-idees" className="annotation annotation-section">
            Boîte à idées
          </h2>
          {compte.organise && (
            <Link prefetch={false} href="/admin/sorties/idee">
              + Proposer une idée
            </Link>
          )}
        </div>
        {sorties.idees.length ? (
          <ul className={articles.liste}>
            {sorties.idees.map((idee) => (
              <Idee key={idee.id_sortie} idee={idee} compte={compte} />
            ))}
          </ul>
        ) : (
          <p className={styles.vide}>La boîte est vide. Un titre suffit pour proposer une sortie.</p>
        )}
        {sorties.archivees.length > 0 && (
          <details className={styles.archives}>
            <summary>Idées archivées ({sorties.archivees.length})</summary>
            <ul className={articles.liste}>
              {sorties.archivees.map((idee) => (
                <Idee key={idee.id_sortie} idee={idee} compte={compte} />
              ))}
            </ul>
          </details>
        )}
      </section>

      <section className={styles.section} aria-labelledby="titre-passees">
        <h2 id="titre-passees" className="annotation annotation-section">
          Passées
        </h2>
        {sorties.passees.length ? (
          <ul className={articles.liste}>
            {sorties.passees.map((sortie) => (
              <Fiche key={sortie.id_sortie} sortie={sortie} />
            ))}
          </ul>
        ) : (
          <p className={styles.vide}>Les sorties faites et leurs bilans s&apos;afficheront ici.</p>
        )}
      </section>
    </>
  );
}

// L'action principale dépend de la personne : organiser, ou proposer.
function Entete({ organise }) {
  return (
    <header className={pageStyles.entete}>
      <div className={pageStyles.titres}>
        <p className="annotation">Vie de l&apos;équipe</p>
        <h1 className={pageStyles.titre}>Sorties</h1>
        <p className={pageStyles.saison}>Entre nous : rien de tout ça n&apos;apparaît sur le site.</p>
      </div>
      {organise === true && (
        <Link prefetch={false} href="/admin/sorties/nouvelle" className="bouton">
          + Nouvelle sortie
        </Link>
      )}
      {organise === false && (
        <Link prefetch={false} href="/admin/sorties/idee" className="bouton">
          + Proposer une idée
        </Link>
      )}
    </header>
  );
}

function Fiche({ sortie }) {
  const cout = dinars(sortie.statut === "FAITE" ? (sortie.cout_reel ?? sortie.cout_personne) : sortie.cout_personne);
  return (
    <li className={articles.ligne}>
      <h3 className={articles.titreLigne}>{sortie.titre}</h3>
      <p className={articles.infosLigne}>
        <span className={articles.statut} data-statut={TONS_SORTIE[sortie.statut]}>
          {STATUTS_SORTIE[sortie.statut]}
        </span>
        {sortie.bilanAFaire && (
          <span className={articles.statut} data-statut={TON_BILAN}>
            Bilan à faire
          </span>
        )}
      </p>
      <p className={styles.texte}>
        {[
          sortie.date_sortie ? dateLongue(sortie.date_sortie) : "Date à fixer",
          horaire(sortie.heure_rdv),
          sortie.lieu,
          cout,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <div className={styles.actions}>
        <Link prefetch={false} href={`/admin/sorties/${sortie.id_sortie}`} className={styles.forte}>
          Ouvrir la fiche
        </Link>
      </div>
    </li>
  );
}

function Idee({ idee, compte }) {
  const droits = droitsSortie(idee, compte);
  const adresse = `/admin/sorties/${idee.id_sortie}`;
  const aDesActions = droits.planifier || droits.modifierIdee || droits.archiver || droits.supprimer;

  return (
    <li className={articles.ligne}>
      <h3 className={articles.titreLigne}>{idee.titre}</h3>
      {idee.description && <p className={styles.texte}>{idee.description}</p>}
      <p className={articles.infosLigne}>
        {idee.cout_estime !== null && <span>{idee.cout_estime ? `Environ ${dinars(idee.cout_estime)}` : "Gratuit"}</span>}
        <span>{idee.cree_par === compte.moi ? "Votre idée" : `Proposée par ${idee.auteur ?? "un ancien membre"}`}</span>
      </p>
      {aDesActions && (
        <div className={styles.actions}>
          {droits.planifier && (
            <Link prefetch={false} href={`${adresse}/modifier`} className={styles.forte}>
              Planifier
            </Link>
          )}
          {droits.modifierIdee && (
            <Link prefetch={false} href={adresse}>
              Modifier
            </Link>
          )}
          {droits.archiver && (
            <form action={agirSurSortie}>
              <input type="hidden" name="id" value={idee.id_sortie} />
              <button type="submit" name="operation" value={idee.archivee_le ? "ressortir" : "archiver"}>
                {idee.archivee_le ? "Remettre dans la boîte" : "Archiver"}
              </button>
            </form>
          )}
          {droits.supprimer && (
            <FormulaireConfirme
              action={supprimer}
              message={`Supprimer définitivement l'idée « ${idee.titre} » ? Cette action ne s'annule pas.`}
            >
              <input type="hidden" name="id" value={idee.id_sortie} />
              <button type="submit" className={styles.danger}>
                Supprimer
              </button>
            </FormulaireConfirme>
          )}
        </div>
      )}
    </li>
  );
}
