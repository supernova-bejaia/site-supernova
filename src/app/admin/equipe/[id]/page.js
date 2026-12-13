import { Suspense } from "react";
import Link from "next/link";
import { verifierAccesAdmin } from "@/lib/acces-admin";
import { NIVEAUX } from "@/lib/droits";
import { dateLongue } from "@/lib/dates";
import { libelleFonction } from "@/lib/profil";
import { lireMonProfil } from "@/services/profil";
import { listerDepartements, listerFonctions, listerTitulaires, lireMembre } from "@/services/equipe";
import { lireAcces } from "@/services/invitations";
import { RendreAcces, RenvoyerInvitation, RetirerAcces } from "@/components/equipe/Acces";
import {
  AttribuerFonction,
  ChangerDepartement,
  Coordonnees,
  ModifierFiche,
  RetirerFonction,
} from "@/components/equipe/ActionsMembre";
import pageStyles from "../../admin.module.css";
import articlesStyles from "@/components/admin/Articles.module.css";
import styles from "@/components/equipe/Equipe.module.css";

export const metadata = {
  title: "Membre — Espace équipe",
};

const FORMAT_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const LIBELLES_ACCES = {
  PROPRIETAIRE: "Compte propriétaire : son accès ne se retire pas.",
  ACTIF: "Peut se connecter.",
  EN_ATTENTE: "Invitation envoyée, en attente de la première connexion.",
  RETIRE: "Accès retiré : ne peut plus se connecter.",
  AUCUN: "Pas encore de compte.",
};

// Fiche d'un membre du Noyau.
// Tout membre : fonctions en cours et département.
// Direction : coordonnées (à la demande), changement de département,
// nomination et retrait des fonctions, accès à l'espace équipe, historique.
// Jamais sur sa propre fiche (la base le refuse aussi).
export default function PageMembre({ params }) {
  return (
    <div className={`conteneur ${pageStyles.page}`}>
      <Suspense fallback={<p className={pageStyles.chargement}>Chargement…</p>}>
        <FicheMembre params={params} />
      </Suspense>
    </div>
  );
}

async function FicheMembre({ params }) {
  // Contrôle d'accès avant toute lecture (redirige si refusé).
  const { supabase, niveau } = await verifierAccesAdmin();
  const direction = niveau >= NIVEAUX.DIRECTION;
  const { id } = await params;

  const retour = (
    <Link prefetch={false} href="/admin/equipe" className={articlesStyles.retour}>
      <span aria-hidden="true">←</span> Équipe
    </Link>
  );

  let membre = null;
  let moi = null;
  let profil = null;
  let departements = [];
  let fonctions = [];
  let titulaires = {};
  let panne = false;
  if (FORMAT_UUID.test(id)) {
    try {
      [membre, moi, profil, departements, fonctions, titulaires] = await Promise.all([
        lireMembre(supabase, id),
        supabase.rpc("ma_personne").then(({ data }) => data),
        lireMonProfil(supabase),
        direction ? listerDepartements(supabase) : [],
        direction ? listerFonctions(supabase) : [],
        direction ? listerTitulaires(supabase) : {},
      ]);
    } catch (erreur) {
      console.error("Lecture d'un membre impossible :", erreur.message);
      panne = true;
    }
  }

  if (!membre) {
    return (
      <>
        <header className={pageStyles.entete}>
          <div className={pageStyles.titres}>{retour}</div>
        </header>
        <p className={pageStyles.erreur} role="alert">
          {panne
            ? "Cette fiche n'a pas pu être chargée. Rechargez la page dans un instant."
            : "Cette personne n'est pas membre du Noyau en ce moment."}
        </p>
      </>
    );
  }

  const soiMeme = membre.id_personne === moi;
  const peutAgir = direction && !soiMeme;
  // Accès à l'espace équipe (direction). Inconnu en cas de panne : la
  // section n'est alors pas affichée, le reste de la fiche fonctionne.
  let acces = null;
  if (peutAgir) {
    try {
      acces = await lireAcces(supabase, membre.id_personne);
    } catch (erreur) {
      console.error("Lecture d'un accès impossible :", erreur.message);
    }
  }
  // Président et Chief Supervisor : seul le compte propriétaire les attribue
  // et les retire ; Head of : la direction.
  const proprietaire = Boolean(profil?.proprietaire);
  const peutRetirer = (fonction) =>
    peutAgir && !fonction.parPassation && (fonction.niveau < NIVEAUX.DIRECTION || proprietaire);
  const attribuables = fonctions.filter((f) => f.niveau < NIVEAUX.DIRECTION || proprietaire);
  // Head of de son propre département : il y reste tant qu'il l'est.
  const headOfDeSonDepartement = membre.fonctions.some(
    (f) => f.code === "HEAD_OF" && f.idDepartement && f.idDepartement === membre.id_departement
  );

  return (
    <article className={styles.fiche}>
      <header className={pageStyles.entete}>
        <div className={pageStyles.titres}>
          {retour}
          <h1 className={pageStyles.titre}>
            {membre.prenom} {membre.nom}
          </h1>
          {membre.fondateur && <p className={styles.fondateur}>Fondateur</p>}
        </div>
      </header>

      {soiMeme && direction && (
        <p className={styles.note}>
          C&apos;est votre fiche : personne ne modifie ses propres fonctions ni son propre département.
        </p>
      )}

      {/* ---------- Fonctions ---------- */}
      <section className={styles.bloc} aria-labelledby="titre-fonctions">
        <h2 id="titre-fonctions" className={styles.titreBloc}>
          {membre.fonctions.length > 1 ? "Fonctions" : "Fonction"}
        </h2>
        <ul className={styles.carte}>
          {membre.fonctions.length === 0 && (
            <li className={styles.element}>
              <span>Membre du Noyau</span>
            </li>
          )}
          {membre.fonctions.map((fonction) => (
            <li key={fonction.id} className={styles.element}>
              <span className={styles.elementTexte}>
                <strong>{libelleFonction(fonction)}</strong>
                <span className={styles.depuis}>depuis le {dateLongue(fonction.debut)}</span>
              </span>
              {peutRetirer(fonction) && <RetirerFonction idOccupation={fonction.id} libelle={libelleFonction(fonction)} />}
              {peutAgir && fonction.parPassation && (
                <span className={styles.aide}>Se termine à la nomination d&apos;un successeur</span>
              )}
            </li>
          ))}
          {peutAgir && (
            <li className={styles.element}>
              <AttribuerFonction
                idPersonne={membre.id_personne}
                fonctions={attribuables}
                departements={departements}
                titulaires={titulaires}
              />
            </li>
          )}
        </ul>
      </section>

      {/* ---------- Département ---------- */}
      <section className={styles.bloc} aria-labelledby="titre-departement">
        <h2 id="titre-departement" className={styles.titreBloc}>
          Département
        </h2>
        <div className={styles.carte}>
          <div className={styles.element}>
            {peutAgir ? (
              <ChangerDepartement
                idAdhesion={membre.id_adhesion}
                idDepartement={membre.id_departement}
                nomDepartement={membre.departement}
                headOf={headOfDeSonDepartement}
                departements={departements}
              />
            ) : (
              <span>{membre.departement ?? "Aucun pour le moment"}</span>
            )}
          </div>
        </div>
      </section>

      {/* ---------- Direction : coordonnées et historique ---------- */}
      {direction && (
        <section className={styles.bloc} aria-labelledby="titre-coordonnees">
          <h2 id="titre-coordonnees" className={styles.titreBloc}>
            Coordonnées et fiche
          </h2>
          <div className={styles.carte}>
            <div className={styles.element}>
              <Coordonnees idPersonne={membre.id_personne} />
            </div>
            <div className={styles.element}>
              <ModifierFiche idPersonne={membre.id_personne} />
            </div>
          </div>
        </section>
      )}

      {/* ---------- Direction : accès à l'espace équipe ---------- */}
      {acces && (
        <section className={styles.bloc} aria-labelledby="titre-acces">
          <h2 id="titre-acces" className={styles.titreBloc}>
            Accès à l&apos;espace équipe
          </h2>
          <div className={styles.carte}>
            <div className={styles.element}>
              <span>{LIBELLES_ACCES[acces]}</span>
              {acces === "RETIRE" && <RendreAcces idPersonne={membre.id_personne} />}
              {acces === "AUCUN" && (
                <Link href="/admin/equipe/inviter" prefetch={false} className="bouton bouton-secondaire">
                  Inviter, avec l&apos;email de sa fiche
                </Link>
              )}
            </div>
            {acces === "EN_ATTENTE" && (
              <div className={styles.element}>
                <RenvoyerInvitation idPersonne={membre.id_personne} />
              </div>
            )}
            {(acces === "ACTIF" || acces === "EN_ATTENTE") && (
              <div className={styles.element}>
                <RetirerAcces idPersonne={membre.id_personne} prenom={membre.prenom} />
              </div>
            )}
          </div>
        </section>
      )}

      {direction && membre.historique.length > 0 && (
        <details className={styles.historique}>
          <summary>Fonctions passées ({membre.historique.length})</summary>
          <ul>
            {membre.historique.map((fonction) => (
              <li key={fonction.id}>
                <strong>{libelleFonction(fonction)}</strong>, du {dateLongue(fonction.debut)} au{" "}
                {dateLongue(fonction.fin)}
                {fonction.motifFin && <span className={styles.depuis}> — {fonction.motifFin}</span>}
              </li>
            ))}
          </ul>
        </details>
      )}
    </article>
  );
}
