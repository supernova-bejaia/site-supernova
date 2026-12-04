import { Suspense } from "react";
import Link from "next/link";
import { verifierAccesAdmin } from "@/lib/acces-admin";
import { NIVEAUX } from "@/lib/droits";
import { titrePrincipal } from "@/lib/profil";
import { lireMonProfil } from "@/services/profil";
import { obtenirAccueil } from "@/services/accueil";
import { obtenirTableauDeBord } from "@/services/tableau-de-bord";
import { dateLongue } from "@/lib/dates";
import Indicateur from "@/components/admin/Indicateur";
import TableauInscriptions from "@/components/admin/TableauInscriptions";
import Repartition from "@/components/admin/Repartition";
import BoutonInstallation from "@/components/admin/BoutonInstallation";
import Source from "@/components/admin/Source";
import styles from "./admin.module.css";
import accueil from "./Accueil.module.css";

export const metadata = {
  title: "Tableau de bord — Espace équipe",
};

// Tableau de bord de l'espace équipe, propre à chaque membre du Noyau.
//
// Peu de choses à l'écran, dans l'ordre où on en a besoin :
//   1. les actions fréquentes (ajouter un contact, créer un brouillon) ;
//   2. Head of et plus : ce qui attend une décision ;
//   3. mes brouillons ;
//   4. Head of et plus : les chiffres de l'Orbite.
// Le reste (modifier, publier, supprimer…) se fait depuis chaque outil,
// qui n'affiche que les actions permises au compte connecté.
//
// Tout ce qui dépend de la session est rendu à la demande, derrière
// <Suspense> : rien n'est préparé à l'avance ni mis en cache.
export default function PageAccueil() {
  return (
    <div className={`conteneur ${styles.page}`}>
      <Suspense fallback={<p className={styles.chargement}>Chargement…</p>}>
        <Accueil />
      </Suspense>
    </div>
  );
}

async function Accueil() {
  // Contrôle d'accès, avant toute lecture (redirige si refusé).
  const { supabase, niveau, applicationInstallee } = await verifierAccesAdmin();
  const headOf = niveau >= NIVEAUX.HEAD_OF;

  const [profil, donnees] = await Promise.all([
    lireMonProfil(supabase),
    obtenirAccueil(supabase, { voirATraiter: headOf }).catch((erreur) => {
      console.error("Accueil indisponible :", erreur.message);
      return null;
    }),
  ]);

  return (
    <>
      <header className={styles.entete}>
        <div className={styles.titres}>
          <p className="annotation">{profil ? titrePrincipal(profil) : "Espace équipe"}</p>
          <h1 className={styles.titre}>
            {profil ? (
              <>
                Bonjour <span className="accent">{profil.prenom}.</span>
              </>
            ) : (
              "Tableau de bord"
            )}
          </h1>
        </div>
        <BoutonInstallation dejaInstallee={applicationInstallee} />
      </header>

      {/* ---------- Actions fréquentes ---------- */}
      <nav className={accueil.actions} aria-label="Actions rapides">
        <Link href="/admin/contacts/nouveau" prefetch={false} className="bouton">
          Ajouter un contact
        </Link>
        <Link href="/admin/evenements/nouveau" prefetch={false} className="bouton bouton-secondaire">
          Créer un événement
        </Link>
        <Link href="/admin/articles/nouveau" prefetch={false} className="bouton bouton-secondaire">
          Écrire un article
        </Link>
      </nav>

      {!donnees ? (
        <p className={styles.erreur} role="alert">
          Les données n&apos;ont pas pu être chargées. Rechargez la page dans un instant.
        </p>
      ) : (
        <>
          {donnees.aTraiter && <ATraiter elements={donnees.aTraiter} />}
          <MesBrouillons brouillons={donnees.brouillons} />
        </>
      )}

      {headOf && <ChiffresOrbite supabase={supabase} />}
    </>
  );
}

// ---------- À traiter (Head of et plus) ----------
function ATraiter({ elements }) {
  const lignes = [
    {
      nombre: elements.evenements,
      texte: elements.evenements > 1 ? "événements en brouillon" : "événement en brouillon",
      lien: "/admin/evenements",
    },
    {
      nombre: elements.articles,
      texte: elements.articles > 1 ? "articles en brouillon" : "article en brouillon",
      lien: "/admin/articles",
    },
    {
      nombre: elements.photos,
      texte: elements.photos > 1 ? "photos à valider" : "photo à valider",
      lien: "/admin/evenements",
    },
  ].filter((ligne) => ligne.nombre > 0);

  return (
    <section className={accueil.bloc} aria-labelledby="titre-a-traiter">
      <h2 id="titre-a-traiter" className={accueil.titreBloc}>
        À traiter
      </h2>
      <Source>compté dans la base : brouillons de toute l&apos;équipe, photos envoyées pas encore validées</Source>
      {lignes.length ? (
        <ul className={accueil.liste}>
          {lignes.map((ligne) => (
            <li key={ligne.texte}>
              <Link href={ligne.lien} prefetch={false} className={accueil.ligne}>
                <span className={accueil.nombre}>{ligne.nombre}</span>
                <span>{ligne.texte}</span>
                <span className={accueil.fleche} aria-hidden="true">
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className={accueil.calme}>Rien en attente.</p>
      )}
    </section>
  );
}

// ---------- Mes brouillons (tout le monde) ----------
function MesBrouillons({ brouillons }) {
  return (
    <section className={accueil.bloc} aria-labelledby="titre-brouillons">
      <h2 id="titre-brouillons" className={accueil.titreBloc}>
        Mes brouillons
      </h2>
      <Source>vos événements et articles encore en brouillon</Source>
      {brouillons.length ? (
        <ul className={accueil.liste}>
          {brouillons.map((brouillon) => (
            <li key={brouillon.lien}>
              <Link href={brouillon.lien} prefetch={false} className={accueil.ligne}>
                <span className={accueil.type}>{brouillon.type}</span>
                <span className={accueil.titreLigne}>{brouillon.titre}</span>
                <span className={accueil.fleche} aria-hidden="true">
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className={accueil.calme}>Aucun brouillon en cours.</p>
      )}
    </section>
  );
}

// ---------- Chiffres de l'Orbite (Head of et plus) ----------
async function ChiffresOrbite({ supabase }) {
  let donnees;
  try {
    donnees = await obtenirTableauDeBord(supabase);
  } catch (erreur) {
    console.error("Chiffres de l'Orbite indisponibles :", erreur.message);
    return (
      <p className={styles.erreur} role="alert">
        Les chiffres de l&apos;Orbite n&apos;ont pas pu être chargés.
      </p>
    );
  }

  if (!donnees.saison) {
    return <p className={styles.vide}>Aucune saison n&apos;est active pour le moment.</p>;
  }

  return (
    <>
      <section className={styles.section} aria-labelledby="titre-orbite">
        <h2 id="titre-orbite" className="annotation annotation-section">
          <span className="numero">01</span> Orbite · {donnees.saison.nom}
        </h2>
        <p className={styles.saison}>Saison commencée le {dateLongue(donnees.saison.date_debut)}</p>
        <Source>formulaire « Rejoindre » du site : adhésions de la saison active</Source>
        <div className={styles.grilleIndicateurs}>
          <Indicateur libelle="Membres Orbite" valeur={donnees.membresOrbite} precision="Saison en cours" accent />
          <Indicateur libelle="7 derniers jours" valeur={donnees.inscriptions7Jours} precision="Nouvelles inscriptions" />
          <Indicateur libelle="30 derniers jours" valeur={donnees.inscriptions30Jours} precision="Nouvelles inscriptions" />
          <Indicateur
            libelle="Newsletter"
            valeur={donnees.abonnesNewsletter}
            precision={`sur ${donnees.membresOrbite} membre${donnees.membresOrbite > 1 ? "s" : ""} Orbite`}
          />
        </div>
        <dl className={styles.complements}>
          <div>
            <dt>Membres du Noyau</dt>
            <dd>{donnees.membresNoyau}</dd>
          </div>
          <div>
            <dt>Orbite à renouveler</dt>
            <dd>{donnees.enAttenteRenouvellement}</dd>
          </div>
        </dl>
      </section>

      <section className={styles.section} aria-labelledby="titre-inscriptions">
        <h2 id="titre-inscriptions" className="annotation annotation-section">
          <span className="numero">02</span> Dernières inscriptions
        </h2>
        <Source>formulaire « Rejoindre » du site, les plus récentes d&apos;abord</Source>
        <TableauInscriptions lignes={donnees.dernieresInscriptions} />
      </section>

      <section className={styles.section} aria-labelledby="titre-repartition">
        <h2 id="titre-repartition" className="annotation annotation-section">
          <span className="numero">03</span> Répartition des membres Orbite
        </h2>
        <Source>réponses au formulaire « Rejoindre » : établissement et centres d&apos;intérêt</Source>
        <div className={styles.grilleRepartitions}>
          <Repartition titre="Par établissement" elements={donnees.parEtablissement} vide="Pas encore de données." />
          <Repartition
            titre="Centres d'intérêt les plus choisis"
            elements={donnees.centresInteret}
            vide="Aucun centre d'intérêt choisi pour l'instant."
          />
        </div>
      </section>
    </>
  );
}
