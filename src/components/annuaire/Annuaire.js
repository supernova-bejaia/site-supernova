"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { normaliserNom } from "@/lib/validation-contact";
import { libelleFonction } from "@/lib/profil";
import Icone from "@/components/admin/Icone";
import styles from "./Annuaire.module.css";

// Annuaire : recherche, filtres et tri, entièrement dans le navigateur
// (les personnes arrivent déjà filtrées par la base selon les droits).
//
// Peu de choses à l'écran : la recherche et le tri restent visibles ; les
// filtres sont rangés derrière « Filtres », avec le nombre de filtres actifs.
//
//   personnes : [{ id, prenom, nom, lien, cercle?, actif?, departement,
//                  idDepartement, fonctions, niveauFonction, centres?,
//                  etablissement?, filiere?, annee?, saisons?, newsletter?,
//                  depuis?, enAttente? }]
//   enAttente : adhésion Orbite suspendue, en attente de renouvellement.
//   filtres   : clés des filtres proposés (voir FILTRES)
//   tris      : clés des tris proposés (voir TRIS), le premier par défaut
//   departements : [{ id_departement, nom }]

const TOUS = "";

export const TRIS = {
  nom: { libelle: "Nom (A → Z)", comparer: (a, b) => comparerNoms(a, b) },
  fonction: {
    libelle: "Fonction",
    comparer: (a, b) => b.niveauFonction - a.niveauFonction || comparerNoms(a, b),
  },
  departement: {
    libelle: "Département",
    comparer: (a, b) =>
      (a.departement ?? "~").localeCompare(b.departement ?? "~", "fr") || comparerNoms(a, b),
  },
  recents: {
    libelle: "Adhésion (récents d'abord)",
    comparer: (a, b) => (b.depuis ?? "").localeCompare(a.depuis ?? "") || comparerNoms(a, b),
  },
  anciens: {
    libelle: "Adhésion (anciens d'abord)",
    comparer: (a, b) => (a.depuis ?? "").localeCompare(b.depuis ?? "") || comparerNoms(a, b),
  },
};

function comparerNoms(a, b) {
  return (
    a.prenom.localeCompare(b.prenom, "fr", { sensitivity: "base" }) ||
    a.nom.localeCompare(b.nom, "fr", { sensitivity: "base" })
  );
}

const NIVEAUX_FONCTION = { direction: 3, head_of: 2 };

// Valeurs distinctes d'un champ, triées, pour les listes de choix.
const valeurs = (personnes, champ) =>
  [...new Set(personnes.flatMap((p) => p[champ] ?? []).filter(Boolean))].sort((a, b) =>
    String(a).localeCompare(String(b), "fr")
  );

const FILTRES_VIDES = {
  cercle: TOUS,
  statut: "actifs",
  departement: TOUS,
  fonction: TOUS,
  centres: [],
  etablissement: TOUS,
  filiere: TOUS,
  annee: TOUS,
  saison: TOUS,
  newsletter: TOUS,
};

export default function Annuaire({ personnes, filtres = [], tris = ["nom"], departements = [], vide }) {
  const [recherche, setRecherche] = useState("");
  const rechercheDifferee = useDeferredValue(recherche);
  const [choix, setChoix] = useState(FILTRES_VIDES);
  const [tri, setTri] = useState(tris[0]);
  const [panneauOuvert, setPanneauOuvert] = useState(false);

  const propose = (cle) => filtres.includes(cle);
  const changer = (cle, valeur) => setChoix((actuel) => ({ ...actuel, [cle]: valeur }));
  const basculerCentre = (centre) =>
    setChoix((actuel) => ({
      ...actuel,
      centres: actuel.centres.includes(centre)
        ? actuel.centres.filter((c) => c !== centre)
        : [...actuel.centres, centre],
    }));

  // Choix possibles, tirés des personnes elles-mêmes.
  const options = useMemo(
    () => ({
      centres: valeurs(personnes, "centres"),
      etablissement: valeurs(personnes, "etablissement"),
      filiere: valeurs(personnes, "filiere"),
      annee: valeurs(personnes, "annee"),
      saison: valeurs(personnes, "saisons"),
    }),
    [personnes]
  );

  const terme = normaliserNom(rechercheDifferee);

  const affichees = useMemo(() => {
    const garder = (p) => {
      if (terme) {
        const texte = normaliserNom(
          [p.prenom, p.nom, p.etablissement, p.filiere, p.departement].filter(Boolean).join(" ")
        );
        if (!texte.includes(terme)) return false;
      }
      if (propose("statut") && choix.statut === "actifs" && p.actif === false) return false;
      if (propose("statut") && choix.statut === "attente" && !p.enAttente) return false;
      if (propose("statut") && choix.statut === "anciens" && (p.actif !== false || p.enAttente)) return false;
      if (choix.cercle && p.cercle !== choix.cercle) return false;
      if (choix.departement === "aucun" && p.idDepartement) return false;
      if (choix.departement && choix.departement !== "aucun" && p.idDepartement !== choix.departement) {
        return false;
      }
      if (choix.fonction === "membre" && p.niveauFonction > 0) return false;
      if (NIVEAUX_FONCTION[choix.fonction] && p.niveauFonction !== NIVEAUX_FONCTION[choix.fonction]) {
        return false;
      }
      // Centres d'intérêt : au moins un des centres choisis.
      if (choix.centres.length && !choix.centres.some((c) => p.centres?.includes(c))) return false;
      if (choix.etablissement && p.etablissement !== choix.etablissement) return false;
      if (choix.filiere && p.filiere !== choix.filiere) return false;
      if (choix.annee && p.annee !== choix.annee) return false;
      if (choix.saison && !p.saisons?.includes(choix.saison)) return false;
      if (choix.newsletter === "oui" && !p.newsletter) return false;
      if (choix.newsletter === "non" && p.newsletter) return false;
      return true;
    };
    return personnes.filter(garder).sort(TRIS[tri].comparer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [personnes, terme, choix, tri]);

  // Nombre de filtres actifs (le statut « actifs » est la valeur normale).
  const nombreFiltres = Object.entries(choix).filter(([cle, valeur]) => {
    if (!propose(cle)) return false;
    if (cle === "statut") return valeur !== "actifs";
    return Array.isArray(valeur) ? valeur.length > 0 : valeur !== TOUS;
  }).length;

  return (
    <div className={styles.annuaire}>
      {/* ---------- Recherche, filtres, tri ---------- */}
      <div className={styles.barre}>
        <label className={styles.recherche}>
          <span className="lecteur-ecran">Rechercher</span>
          <input
            type="search"
            value={recherche}
            onChange={(evenement) => setRecherche(evenement.target.value)}
            placeholder="Nom, établissement, filière…"
            autoComplete="off"
            enterKeyHint="search"
          />
        </label>

        <div className={styles.commandes}>
          {filtres.length > 0 && (
            <button
              type="button"
              className={styles.boutonFiltres}
              aria-expanded={panneauOuvert}
              aria-controls="panneau-filtres"
              onClick={() => setPanneauOuvert(!panneauOuvert)}
            >
              Filtres
              {nombreFiltres > 0 && <span className={styles.pastilleNombre}>{nombreFiltres}</span>}
            </button>
          )}

          {tris.length > 1 && (
            <label className={styles.tri}>
              <span className="lecteur-ecran">Trier par</span>
              <select value={tri} onChange={(evenement) => setTri(evenement.target.value)}>
                {tris.map((cle) => (
                  <option key={cle} value={cle}>
                    Tri : {TRIS[cle].libelle}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>

      {/* ---------- Panneau des filtres, replié par défaut ---------- */}
      {panneauOuvert && (
        <div id="panneau-filtres" className={styles.panneau}>
          {propose("cercle") && (
            <Pastilles
              titre="Cercle"
              valeur={choix.cercle}
              choix={[
                [TOUS, "Tous"],
                ["NOYAU", "Noyau"],
                ["ORBITE", "Orbite"],
              ]}
              onChange={(v) => changer("cercle", v)}
            />
          )}
          {propose("statut") && (
            <Pastilles
              titre="Adhésion"
              valeur={choix.statut}
              choix={[
                ["actifs", "En cours"],
                ["attente", "À renouveler"],
                ["anciens", "Terminée"],
                [TOUS, "Toutes"],
              ]}
              onChange={(v) => changer("statut", v)}
            />
          )}
          {propose("fonction") && (
            <Pastilles
              titre="Fonction"
              valeur={choix.fonction}
              choix={[
                [TOUS, "Toutes"],
                ["direction", "Direction"],
                ["head_of", "Head of"],
                ["membre", "Sans fonction"],
              ]}
              onChange={(v) => changer("fonction", v)}
            />
          )}
          {propose("departement") && (
            <Liste
              titre="Département"
              valeur={choix.departement}
              choix={[
                [TOUS, "Tous"],
                ...departements.map((d) => [d.id_departement, d.nom]),
                ["aucun", "Sans département"],
              ]}
              onChange={(v) => changer("departement", v)}
            />
          )}
          {propose("centres") && options.centres.length > 0 && (
            <fieldset className={styles.groupe}>
              <legend className={styles.titreGroupe}>Centres d&apos;intérêt (au moins un)</legend>
              <div className={styles.pastilles}>
                {options.centres.map((centre) => (
                  <button
                    key={centre}
                    type="button"
                    className={styles.pastille}
                    aria-pressed={choix.centres.includes(centre)}
                    onClick={() => basculerCentre(centre)}
                  >
                    {centre}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {propose("etablissement") && options.etablissement.length > 0 && (
            <Liste
              titre="Établissement"
              valeur={choix.etablissement}
              choix={[[TOUS, "Tous"], ...options.etablissement.map((v) => [v, v])]}
              onChange={(v) => changer("etablissement", v)}
            />
          )}
          {propose("filiere") && options.filiere.length > 0 && (
            <Liste
              titre="Filière"
              valeur={choix.filiere}
              choix={[[TOUS, "Toutes"], ...options.filiere.map((v) => [v, v])]}
              onChange={(v) => changer("filiere", v)}
            />
          )}
          {propose("annee") && options.annee.length > 0 && (
            <Liste
              titre="Année"
              valeur={choix.annee}
              choix={[[TOUS, "Toutes"], ...options.annee.map((v) => [v, v])]}
              onChange={(v) => changer("annee", v)}
            />
          )}
          {propose("saison") && options.saison.length > 0 && (
            <Liste
              titre="Saison"
              valeur={choix.saison}
              choix={[[TOUS, "Toutes"], ...options.saison.map((v) => [v, v])]}
              onChange={(v) => changer("saison", v)}
            />
          )}
          {propose("newsletter") && (
            <Pastilles
              titre="Newsletter"
              valeur={choix.newsletter}
              choix={[
                [TOUS, "Tous"],
                ["oui", "Abonnés"],
                ["non", "Non abonnés"],
              ]}
              onChange={(v) => changer("newsletter", v)}
            />
          )}

          <div className={styles.piedPanneau}>
            <button type="button" className={styles.lienDiscret} onClick={() => setChoix(FILTRES_VIDES)}>
              Réinitialiser
            </button>
            <button type="button" className="bouton" onClick={() => setPanneauOuvert(false)}>
              Voir {affichees.length} résultat{affichees.length > 1 ? "s" : ""}
            </button>
          </div>
        </div>
      )}

      {/* ---------- Résultats ---------- */}
      <p className={styles.compte} aria-live="polite">
        {affichees.length} personne{affichees.length > 1 ? "s" : ""}
        {affichees.length !== personnes.length ? ` sur ${personnes.length}` : ""}
        {nombreFiltres > 0 && (
          <>
            {" · "}
            <button type="button" className={styles.lienDiscret} onClick={() => setChoix(FILTRES_VIDES)}>
              effacer les filtres
            </button>
          </>
        )}
      </p>

      {affichees.length === 0 ? (
        <p className={styles.vide}>{personnes.length === 0 ? vide : "Aucun résultat."}</p>
      ) : (
        <ul className={styles.lignes}>
          {affichees.map((p) => (
            <li key={p.id}>
              <Link prefetch={false} href={p.lien} className={styles.ligne}>
                <span className={styles.nom}>
                  {p.prenom} {p.nom}
                </span>
                <span className={styles.infos}>
                  {p.cercle && (
                    <span className={styles.badge} data-cercle={p.cercle} data-attente={p.enAttente || undefined}>
                      {p.cercle === "NOYAU" ? "Noyau" : "Orbite"}
                      {p.enAttente ? " · à renouveler" : p.actif === false ? " · terminée" : ""}
                    </span>
                  )}
                  {p.fonctions.map((fonction) => (
                    <span
                      key={`${fonction.libelle}-${fonction.departement}`}
                      className={styles.badge}
                      data-niveau={fonction.niveau}
                    >
                      {libelleFonction(fonction)}
                    </span>
                  ))}
                  {!p.cercle && p.fonctions.length === 0 && <span className={styles.badge}>Membre</span>}
                  <span>
                    {[p.departement, p.etablissement, p.filiere, p.annee].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <Icone nom="chevron" className={styles.fleche} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Choix unique en pastilles (peu de valeurs).
function Pastilles({ titre, valeur, choix, onChange }) {
  return (
    <fieldset className={styles.groupe}>
      <legend className={styles.titreGroupe}>{titre}</legend>
      <div className={styles.pastilles}>
        {choix.map(([v, libelle]) => (
          <button
            key={v || "tous"}
            type="button"
            className={styles.pastille}
            aria-pressed={valeur === v}
            onClick={() => onChange(v)}
          >
            {libelle}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

// Choix unique en liste déroulante (beaucoup de valeurs).
function Liste({ titre, valeur, choix, onChange }) {
  return (
    <label className={styles.groupe}>
      <span className={styles.titreGroupe}>{titre}</span>
      <select className={styles.select} value={valeur} onChange={(evenement) => onChange(evenement.target.value)}>
        {choix.map(([v, libelle]) => (
          <option key={v || "tous"} value={v}>
            {libelle}
          </option>
        ))}
      </select>
    </label>
  );
}
