import { Suspense } from "react";
import Link from "next/link";
import { verifierAccesAdmin } from "@/lib/acces-admin";
import { NIVEAUX } from "@/lib/droits";
import { titrePrincipal } from "@/lib/profil";
import { lireMonProfil } from "@/services/profil";
import { obtenirAccueil } from "@/services/accueil";
import { obtenirTableauDeBord } from "@/services/tableau-de-bord";
import { listerBilansAFaire } from "@/services/sorties";
import { dateLongue, horaire, joursAvant, partiesDate } from "@/lib/dates";
import Icone from "@/components/admin/Icone";
import Indicateur from "@/components/admin/Indicateur";
import DernieresInscriptions from "@/components/admin/DernieresInscriptions";
import Repartition from "@/components/admin/Repartition";
import BoutonInstallation from "@/components/admin/BoutonInstallation";
import Source from "@/components/admin/Source";
import styles from "./admin.module.css";
import accueil from "./Accueil.module.css";

export const metadata = {
  title: "Tableau de bord — Espace équipe",
};

// Tableau de bord de l'espace équipe (« poste de pilotage »), propre à
// chaque membre du Noyau.
//
// Peu de choses à l'écran, dans l'ordre où on en a besoin :
//   1. les actions fréquentes (ajouter un contact, créer un brouillon) ;
//   2. Head of et plus : ce qui attend une décision ; équipe Membership et
//      direction : les bilans de sortie qui manquent ;
//   3. le prochain événement publié et ses inscrits ;
//   4. mes brouillons ;
//   5. Head of et plus : les chiffres de l'Orbite.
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

  const [profil, donnees, bilans] = await Promise.all([
    lireMonProfil(supabase),
    obtenirAccueil(supabase, { voirATraiter: headOf }).catch((erreur) => {
      console.error("Accueil indisponible :", erreur.message);
      return null;
    }),
    // Un simple rappel : s'il ne se charge pas, l'accueil s'affiche sans lui.
    listerBilansAFaire(supabase).catch((erreur) => {
      console.error("Bilans de sortie indisponibles :", erreur.message);
      return [];
    }),
  ]);

  return (
    <div className={accueil.tableau} data-head-of={headOf || undefined}>
      <header className={accueil.salut}>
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
        <Link href="/admin/contacts/nouveau" prefetch={false} className={`${accueil.action} ${accueil.principale}`}>
          <Icone nom="contacts" />
          Ajouter un contact
        </Link>
        <Link href="/admin/evenements/nouveau" prefetch={false} className={accueil.action}>
          <Icone nom="evenements" />
          Créer un événement
        </Link>
        <Link href="/admin/articles/nouveau" prefetch={false} className={accueil.action}>
          <Icone nom="articles" />
          Écrire un article
        </Link>
      </nav>

      {bilans.length > 0 && <BilansAFaire sorties={bilans} />}

      {!donnees ? (
        <p className={`${styles.erreur} ${accueil.pleineLargeur}`} role="alert">
          Les données n&apos;ont pas pu être chargées. Rechargez la page dans un instant.
        </p>
      ) : (
        <>
          {donnees.aTraiter && <ATraiter elements={donnees.aTraiter} />}
          <ProchainEvenement evenement={donnees.prochain} />
          <MesBrouillons brouillons={donnees.brouillons} />
        </>
      )}

      {headOf && <ChiffresOrbite supabase={supabase} />}
    </div>
  );
}

// Une puce d'état : couleur + icône + mot, jamais la couleur seule.
function Pastille({ ton, icone, children }) {
  return (
    <span className={accueil.pastille} data-ton={ton}>
      {icone && <Icone nom={icone} taille={12} />}
      {children}
    </span>
  );
}

// ---------- À traiter (Head of et plus) ----------
function ATraiter({ elements }) {
  const lignes = [
    {
      nombre: elements.photos,
      texte: elements.photos > 1 ? "photos à valider" : "photo à valider",
      lien: "/admin/evenements",
    },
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
  ].filter((ligne) => ligne.nombre > 0);
  const total = lignes.reduce((somme, ligne) => somme + ligne.nombre, 0);

  return (
    <section className={`${accueil.bloc} ${accueil.blocTraiter}`} aria-labelledby="titre-a-traiter">
      <h2 id="titre-a-traiter" className={accueil.titreBloc}>
        À traiter
      </h2>
      <Source>compté dans la base : brouillons de toute l&apos;équipe, photos envoyées pas encore validées</Source>
      {lignes.length ? (
        <div className={accueil.carte}>
          <div className={accueil.total}>
            <p>
              <b>{total}</b>
              <span>{total > 1 ? "éléments attendent une décision" : "élément attend une décision"}</span>
            </p>
            <Pastille ton="attention" icone="alerte">
              À décider
            </Pastille>
          </div>
          <ul className={accueil.liste}>
            {lignes.map((ligne) => (
              <li key={ligne.texte}>
                <Link href={ligne.lien} prefetch={false} className={accueil.ligne}>
                  <span className={accueil.nombre}>{ligne.nombre}</span>
                  <span className={accueil.texteLigne}>{ligne.texte}</span>
                  <Icone nom="chevron" className={accueil.chevron} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className={`${accueil.carte} ${accueil.calme}`}>
          <Pastille ton="ok" icone="coche">
            À jour
          </Pastille>
          Rien en attente.
        </p>
      )}
    </section>
  );
}

// ---------- Bilans de sortie qui manquent (équipe Membership, direction) ----------
function BilansAFaire({ sorties }) {
  return (
    <section className={`${accueil.bloc} ${accueil.pleineLargeur}`} aria-labelledby="titre-bilans">
      <h2 id="titre-bilans" className={accueil.titreBloc}>
        Sorties de l&apos;équipe
      </h2>
      <Source>sorties passées depuis deux jours ou plus, dont le bilan est vide</Source>
      <ul className={`${accueil.carte} ${accueil.liste}`}>
        {sorties.map((sortie) => (
          <li key={sortie.id_sortie}>
            <Link href={`/admin/sorties/${sortie.id_sortie}/bilan`} prefetch={false} className={accueil.ligne}>
              <span className={accueil.texteLigne}>
                <span className={accueil.type}>{dateLongue(sortie.date_sortie)}</span>
                {sortie.titre}
              </span>
              <Pastille ton="attention" icone="horloge">
                Bilan à faire
              </Pastille>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---------- Prochain événement publié (tout le monde) ----------
function ProchainEvenement({ evenement }) {
  const jours = evenement ? joursAvant(evenement.debut) : null;
  const { date, heure } = evenement ? partiesDate(evenement.debut) : {};

  return (
    <section className={`${accueil.bloc} ${accueil.blocProchain}`} aria-labelledby="titre-prochain">
      <div className={accueil.enteteBloc}>
        <h2 id="titre-prochain" className={accueil.titreBloc}>
          Prochain événement
        </h2>
        <Link href="/admin/evenements" prefetch={false} className={accueil.tous}>
          Tous
        </Link>
      </div>
      <Source>événements publiés à venir ; inscrits via le formulaire du site</Source>
      {evenement ? (
        <Link href={evenement.lien} prefetch={false} className={`${accueil.carte} ${accueil.evenement}`}>
          <span className={accueil.hautEvenement}>
            <span>
              <strong>{evenement.titre}</strong>
              <small>
                {dateLongue(date)} · {horaire(heure)}
              </small>
            </span>
            <span
              className={accueil.compteRebours}
              aria-label={jours === 0 ? "Aujourd'hui" : `Dans ${jours} jour${jours > 1 ? "s" : ""}`}
            >
              {jours === 0 ? "Auj." : `J–${jours}`}
            </span>
          </span>
          <span className={accueil.piedEvenement}>
            <b>
              {evenement.nombreInscrits}
              <span>inscrit{evenement.nombreInscrits > 1 ? "s" : ""}</span>
            </b>
            <Pastille ton="neutre">Voir les inscrits</Pastille>
          </span>
        </Link>
      ) : (
        <p className={`${accueil.carte} ${accueil.calme}`}>Aucun événement publié à venir.</p>
      )}
    </section>
  );
}

// Un brouillon d'événement dont la date approche : à finir vite.
function Echeance({ debut }) {
  if (!debut) return <Icone nom="chevron" className={accueil.chevron} />;
  const jours = joursAvant(debut);
  if (jours < 0)
    return (
      <Pastille ton="alerte" icone="horloge">
        Date passée
      </Pastille>
    );
  if (jours > 7) return <Icone nom="chevron" className={accueil.chevron} />;
  return (
    <Pastille ton="alerte" icone="horloge">
      {jours === 0 ? "Aujourd'hui" : jours === 1 ? "Demain" : `Dans ${jours} j`}
    </Pastille>
  );
}

// ---------- Mes brouillons (tout le monde) ----------
function MesBrouillons({ brouillons }) {
  return (
    <section className={`${accueil.bloc} ${accueil.blocBrouillons}`} aria-labelledby="titre-brouillons">
      <h2 id="titre-brouillons" className={accueil.titreBloc}>
        Mes brouillons
      </h2>
      <Source>vos événements et articles encore en brouillon</Source>
      {brouillons.length ? (
        <ul className={`${accueil.carte} ${accueil.liste}`}>
          {brouillons.map((brouillon) => (
            <li key={brouillon.lien}>
              <Link href={brouillon.lien} prefetch={false} className={accueil.ligne}>
                <span className={accueil.texteLigne}>
                  <span className={accueil.type}>{brouillon.type}</span>
                  {brouillon.titre}
                </span>
                {brouillon.type === "Événement" ? (
                  <Echeance debut={brouillon.debut} />
                ) : (
                  <Icone nom="chevron" className={accueil.chevron} />
                )}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className={`${accueil.carte} ${accueil.calme}`}>Aucun brouillon en cours.</p>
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
      <p className={`${styles.erreur} ${accueil.pleineLargeur}`} role="alert">
        Les chiffres de l&apos;Orbite n&apos;ont pas pu être chargés.
      </p>
    );
  }

  if (!donnees.saison) {
    return (
      <p className={`${styles.vide} ${accueil.pleineLargeur}`}>Aucune saison n&apos;est active pour le moment.</p>
    );
  }

  return (
    <>
      <section className={`${accueil.bloc} ${accueil.pleineLargeur}`} aria-labelledby="titre-orbite">
        <h2 id="titre-orbite" className={accueil.titreBloc}>
          Orbite · {donnees.saison.nom}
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

      <section className={`${accueil.bloc} ${accueil.blocInscriptions}`} aria-labelledby="titre-inscriptions">
        <h2 id="titre-inscriptions" className={accueil.titreBloc}>
          Dernières inscriptions
        </h2>
        <Source>formulaire « Rejoindre » du site, les plus récentes d&apos;abord</Source>
        <DernieresInscriptions lignes={donnees.dernieresInscriptions} />
      </section>

      <section className={`${accueil.bloc} ${accueil.blocRepartition}`} aria-labelledby="titre-repartition">
        <h2 id="titre-repartition" className={accueil.titreBloc}>
          Répartition des membres Orbite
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
