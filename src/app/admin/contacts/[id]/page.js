import { Suspense } from "react";
import Link from "next/link";
import { verifierAccesAdmin } from "@/lib/acces-admin";
import { dateLongue } from "@/lib/dates";
import { VISIBILITES } from "@/lib/validation-contact";
import { lireContact, lireAccesContact } from "@/services/contacts";
import { accorderAccesContact, retirerAccesContact, supprimerContact } from "@/actions/contacts";
import FormulaireConfirme from "@/components/admin/FormulaireConfirme";
import pageStyles from "../../admin.module.css";
import articlesStyles from "@/components/admin/Articles.module.css";
import styles from "@/components/contacts/Contacts.module.css";


export const metadata = {
  title: "Contact — Espace équipe",
};

const FORMAT_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Fiche d'un contact. Les coordonnées n'apparaissent que si la base les
// livre au compte connecté ; sinon, on indique qui détient le contact.
export default function PageContact({ params, searchParams }) {
  return (
    <div className={`conteneur ${pageStyles.page}`}>
      <Suspense fallback={<p className={pageStyles.chargement}>Chargement du contact…</p>}>
        <FicheContact params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const nomComplet = (personne) => (personne ? `${personne.prenom} ${personne.nom}` : null);

// « 05 55 12 34 56 » → « 0555123456 », pour le lien d'appel.
const numeroAppelable = (numero) => numero.replace(/[^\d+]/g, "");

async function FicheContact({ params, searchParams }) {
  // 1. Contrôle d'accès, avant toute lecture (redirige si refusé).
  const { supabase } = await verifierAccesAdmin();

  const { id } = await params;
  const { etat } = await searchParams;

  // 2. Lecture de la fiche (null si inexistante ou non visible).
  let contact = null;
  let panne = false;
  if (FORMAT_UUID.test(id)) {
    try {
      contact = await lireContact(supabase, id);
    } catch (erreur) {
      console.error("Lecture d'un contact impossible :", erreur.message);
      panne = true;
    }
  }

  const retour = (
    <Link prefetch={false} href="/admin/contacts" className={articlesStyles.retour}>
      <span aria-hidden="true">←</span> Contacts
    </Link>
  );

  if (!contact) {
    return (
      <>
        <header className={pageStyles.entete}>
          <div className={pageStyles.titres}>{retour}</div>
        </header>
        <p className={pageStyles.erreur} role="alert">
          {panne
            ? "Ce contact n'a pas pu être chargé. Rechargez la page dans un instant."
            : "Ce contact n'existe pas, ou vous n'avez pas accès à sa fiche."}
        </p>
      </>
    );
  }

  const referent = nomComplet(contact.referent) ?? "son référent";
  const ajoutePar = nomComplet(contact.ajoute_par);

  return (
    <article className={styles.fiche}>
      {etat === "ajoute" && (
        <p className={styles.notification} role="status">
          Contact enregistré. Vous en êtes le référent.
        </p>
      )}
      
      {etat === "ajoute-acces-erreur" && (
        <p className={pageStyles.erreur} role="alert">
          Contact enregistré, mais certains accès n&apos;ont pas pu être donnés. Vérifiez la
          section « Qui a accès aux coordonnées » plus bas.
        </p>
      )}

      {etat === "modifie" && (
        <p className={styles.notification} role="status">
          Modifications enregistrées.
        </p>
      )}
      {etat === "acces-ajoute" && (
        <p className={styles.notification} role="status">
          Accès accordé.
        </p>
      )}
      {etat === "acces-retire" && (
        <p className={styles.notification} role="status">
          Accès retiré.
        </p>
      )}
      {etat === "acces-erreur" && (
        <p className={pageStyles.erreur} role="alert">
          L&apos;opération n&apos;a pas pu être faite. Réessayez dans un instant.
        </p>
      )}
      {etat === "suppression-erreur" && (
        <p className={pageStyles.erreur} role="alert">
          Le contact n&apos;a pas pu être supprimé. Seul son référent peut le faire ; réessayez dans
          un instant.
        </p>
      )}
      {etat === "suppression-partenaire" && (
        <p className={pageStyles.erreur} role="alert">
          Ce contact est partenaire d&apos;un événement : retirez-le d&apos;abord des partenaires
          de l&apos;événement, puis réessayez.
        </p>
      )}

      <header className={styles.enteteFiche}>
        {retour}
        <h1 className={styles.nomFiche}>{contact.nom}</h1>
        {contact.organisations.length > 0 && (
          <ul className={styles.organisations}>
            {contact.organisations.map((lien) => (
              <li key={lien.organisation} className={lien.actuel ? undefined : styles.ancienne}>
                {[lien.poste, lien.organisation].filter(Boolean).join(" · ")}
                {!lien.actuel && " (ancienne)"}
              </li>
            ))}
          </ul>
        )}
        <p className={styles.badges}>
          <span className={styles.visibilite} data-visibilite={contact.visibilite}>
            {VISIBILITES[contact.visibilite]?.libelle}
          </span>
          {contact.partenaire && <span className={styles.badgePartenaire}>Partenaire</span>}
        </p>
        {contact.peutModifier && (
          <Link
            prefetch={false}
            href={`/admin/contacts/${contact.id_contact}/modifier`}
            className={`bouton bouton-secondaire ${styles.boutonModifier}`}
          >
            Modifier le contact
          </Link>
        )}
      </header>

      {/* ---------- Coordonnées ---------- */}
      <section className={styles.blocFiche} aria-labelledby="titre-coordonnees">
        <h2 id="titre-coordonnees" className={styles.titreBloc}>
          Coordonnées
        </h2>

        {contact.conditions && (
          <p className={styles.conditions}>
            <strong>Conditions :</strong> {contact.conditions}
          </p>
        )}

        {!contact.peutVoirCoordonnees ? (
          <p className={styles.coordonneesMasquees}>
            Contact détenu par <strong>{referent}</strong> : passez par lui ou elle.
          </p>
        ) : contact.coordonnees.length === 0 ? (
          <p className={styles.vide}>Aucune coordonnée enregistrée.</p>
        ) : (
          <ul className={styles.coordonnees}>
            {contact.coordonnees.map((coordonnee) => {
              const telephone = coordonnee.type === "TELEPHONE";
              return (
                <li key={coordonnee.id_coordonnee}>
                  <a
                    className={styles.coordonnee}
                    href={
                      telephone
                        ? `tel:${numeroAppelable(coordonnee.valeur)}`
                        : `mailto:${coordonnee.valeur}`
                    }
                  >
                    <span className={styles.valeurCoordonnee}>
                      <span>{coordonnee.valeur}</span>
                      {(coordonnee.libelle || coordonnee.principal) && (
                        <span className={styles.libelleCoordonnee}>
                          {coordonnee.libelle ?? "Principal"}
                        </span>
                      )}
                    </span>
                    <span className={styles.actionCoordonnee}>{telephone ? "Appeler" : "Écrire"}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* ---------- Rencontre ---------- */}
      <section className={styles.blocFiche} aria-labelledby="titre-rencontre">
        <h2 id="titre-rencontre" className={styles.titreBloc}>
          Rencontre
        </h2>
        <dl className={styles.infos}>
          <div>
            <dt>Où</dt>
            <dd>{contact.lieu_rencontre}</dd>
          </div>
          <div>
            <dt>Quand</dt>
            <dd>{dateLongue(contact.date_rencontre)}</dd>
          </div>
          {contact.raison_rencontre && (
            <div>
              <dt>Pourquoi</dt>
              <dd className={styles.texteLibre}>{contact.raison_rencontre}</dd>
            </div>
          )}
        </dl>
      </section>

      {/* ---------- Suivi ---------- */}
      <section className={styles.blocFiche} aria-labelledby="titre-suivi">
        <h2 id="titre-suivi" className={styles.titreBloc}>
          Suivi
        </h2>
        <dl className={styles.infos}>
          <div>
            <dt>Référent actuel</dt>
            <dd>{referent}</dd>
          </div>
          {ajoutePar && (
            <div>
              <dt>Ajouté par</dt>
              <dd>{ajoutePar}</dd>
            </div>
          )}
        </dl>
      </section>

      {contact.estReferent && contact.visibilite === "RESTREINT" && (
        <SectionAcces
          supabase={supabase}
          idContact={contact.id_contact}
          idReferent={contact.referent?.id_personne}
        />
      )}
      {contact.notes && (
        <section className={styles.blocFiche} aria-labelledby="titre-notes">
          <h2 id="titre-notes" className={styles.titreBloc}>
            Notes
          </h2>
          <p className={styles.texteLibre}>{contact.notes}</p>
        </section>
      )}

      {/* Le référent seul peut supprimer son contact. */}
      {contact.estReferent && (
        <FormulaireConfirme
          action={supprimerContact}
          message={`Supprimer définitivement « ${contact.nom} », ses coordonnées et les accès accordés ? C'est irréversible.`}
          className={styles.zoneSuppression}
        >
          <input type="hidden" name="id_contact" value={contact.id_contact} />
          <button type="submit" className={styles.boutonSupprimer}>
            Supprimer le contact
          </button>
        </FormulaireConfirme>
      )}
    </article>
  );
}

// Initiales d'un membre : « Mehdi Berkati » → « MB ».
const initiales = (membre) =>
  `${membre.prenom?.[0] ?? ""}${membre.nom?.[0] ?? ""}`.toUpperCase();

async function SectionAcces({ supabase, idContact, idReferent }) {
  let donnees = null;
  try {
    donnees = await lireAccesContact(supabase, idContact, idReferent);
  } catch (erreur) {
    console.error("Lecture des accès impossible :", erreur.message);
  }

  return (
    <section className={styles.blocFiche} aria-labelledby="titre-acces">
      <h2 id="titre-acces" className={styles.titreBloc}>
        Qui a accès aux coordonnées
      </h2>

      {!donnees ? (
        <p className={pageStyles.erreur} role="alert">
          La liste des accès n&apos;a pas pu être chargée.
        </p>
      ) : (
        <>
          {donnees.autorises.length === 0 ? (
            <p className={styles.vide}>Pour l&apos;instant, vous êtes la seule personne à voir les coordonnées.</p>
          ) : (
            <ul className={styles.accesListe}>
              {donnees.autorises.map((membre) => (
                <li key={membre.id_personne} className={styles.accesMembre}>
                  <form action={retirerAccesContact}>
                    <input type="hidden" name="id_contact" value={idContact} />
                    <input type="hidden" name="id_membre" value={membre.id_personne} />
                    <span className={styles.accesAvatar} aria-hidden="true">
                      {initiales(membre)}
                    </span>
                    <span className={styles.accesNom}>
                      {membre.prenom} {membre.nom}
                    </span>
                    <button
                      type="submit"
                      className={styles.accesRetirer}
                      aria-label={`Retirer l'accès de ${membre.prenom} ${membre.nom}`}
                    >
                      Retirer
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}

          {donnees.candidats.length > 0 && (
            <form action={accorderAccesContact} className={styles.accesAjout}>
              <input type="hidden" name="id_contact" value={idContact} />
              <label htmlFor="id_membre" className={styles.accesEtiquette}>
                Autoriser un membre à voir les coordonnées
              </label>
              <select
                id="id_membre"
                name="id_membre"
                required
                defaultValue=""
                className={styles.accesSelect}
              >
                <option value="" disabled>
                  Choisir un membre…
                </option>
                {donnees.candidats.map((membre) => (
                  <option key={membre.id_personne} value={membre.id_personne}>
                    {membre.prenom} {membre.nom}
                  </option>
                ))}
              </select>
              <button type="submit" className={styles.accesAutoriser}>
                Autoriser
              </button>
            </form>
          )}
        </>
      )}
    </section>
  );
}