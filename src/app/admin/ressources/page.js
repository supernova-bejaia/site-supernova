import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { verifierAccesAdmin } from "@/lib/acces-admin";
import { NIVEAUX } from "@/lib/droits";
import { iconeRessource } from "@/lib/icone-ressource";
import { CATEGORIES } from "@/lib/validation-ressource";
import { lireMonProfil } from "@/services/profil";
import { listerRessources } from "@/services/ressources";
import { ajouterRessource, modifierRessource, supprimerRessource } from "@/actions/ressources";
import Icone from "@/components/admin/Icone";
import pageStyles from "../admin.module.css";
import articlesStyles from "@/components/admin/Articles.module.css";
import styles from "@/components/admin/Ressources.module.css";

export const metadata = {
  title: "Ressources utiles — Espace équipe",
};

// Niveau à partir duquel on modifie les liens : la direction (migration
// ressources_direction). Sert seulement à afficher les formulaires : la
// base refuse le reste.
const NIVEAU_GESTION = NIVEAUX.DIRECTION;

const NOTIFICATIONS = {
  ajoutee: "Lien ajouté.",
  modifiee: "Lien modifié.",
  supprimee: "Lien supprimé.",
};

const ERREURS = {
  saisie: "Le lien n'a pas été enregistré : vérifiez le titre et l'adresse (elle doit commencer par https://).",
  droits: "Seule la direction peut modifier les ressources.",
  erreur: "L'opération n'a pas pu être faite. Réessayez dans un instant.",
};

// Les liens utiles du collectif, rangés par catégorie. Toute l'équipe
// les consulte ; la direction les ajoute, les modifie et les supprime.
export default function PageRessources({ searchParams }) {
  return (
    <div className={`conteneur ${pageStyles.page}`}>
      <Suspense fallback={<p className={pageStyles.chargement}>Chargement des ressources…</p>}>
        <Ressources searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

// « https://www.instagram.com/supernova » → « instagram.com »
function domaine(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

async function Ressources({ searchParams }) {
  // 1. Contrôle d'accès, avant toute lecture (redirige si refusé).
  const { supabase } = await verifierAccesAdmin();
  const { etat } = await searchParams;

  // 2. Les liens, et le niveau du compte connecté.
  let ressources = null;
  let profil = null;
  try {
    [ressources, profil] = await Promise.all([
      listerRessources(supabase),
      lireMonProfil(supabase),
    ]);
  } catch (erreur) {
    console.error("Ressources indisponibles :", erreur.message);
  }

  const peutGerer = (profil?.niveau ?? 0) >= NIVEAU_GESTION;
  const notification = Object.hasOwn(NOTIFICATIONS, etat ?? "") ? NOTIFICATIONS[etat] : null;
  const erreur = Object.hasOwn(ERREURS, etat ?? "") ? ERREURS[etat] : null;

  const groupes = Object.entries(CATEGORIES)
    .map(([valeur, libelle]) => ({
      valeur,
      libelle,
      liens: (ressources ?? []).filter((ressource) => ressource.categorie === valeur),
    }))
    .filter((groupe) => groupe.liens.length > 0);

  return (
    <>
      <header className={pageStyles.entete}>
        <div className={pageStyles.titres}>
          <Link prefetch={false} href="/admin" className={articlesStyles.retour}>
            <span aria-hidden="true">←</span> Tableau de bord
          </Link>
          <h1 className={pageStyles.titre}>Ressources utiles</h1>
        </div>
      </header>

      <div className={styles.contenu}>
        {notification && (
          <p className={styles.notification} role="status">
            {notification}
          </p>
        )}
        {erreur && (
          <p className={pageStyles.erreur} role="alert">
            {erreur}
          </p>
        )}

        {!ressources ? (
          <p className={pageStyles.erreur} role="alert">
            Les ressources n&apos;ont pas pu être chargées. Rechargez la page dans un instant.
          </p>
        ) : groupes.length === 0 ? (
          <p className={styles.vide}>
            Aucun lien pour l&apos;instant.{peutGerer && " Ajoutez le premier ci-dessous."}
          </p>
        ) : (
          groupes.map((groupe) => (
            <section
              key={groupe.valeur}
              className={styles.groupe}
              aria-labelledby={`groupe-${groupe.valeur}`}
            >
              <h2 id={`groupe-${groupe.valeur}`} className={styles.titreGroupe}>
                {groupe.libelle}
              </h2>
              <ul className={styles.liste}>
                {groupe.liens.map((ressource) => (
                  <li key={ressource.id_ressource} className={styles.ressource}>
                    <a
                      href={ressource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.lien}
                    >
                      <IconeRessource url={ressource.url} titre={ressource.titre} />
                      <span className={styles.texte}>
                        <span className={styles.titre}>{ressource.titre}</span>
                        {ressource.description && (
                          <span className={styles.description}>{ressource.description}</span>
                        )}
                        <span className={styles.domaine}>
                          {domaine(ressource.url)} <span aria-hidden="true">↗</span>
                          <span className={styles.masque}> (s&apos;ouvre dans un nouvel onglet)</span>
                        </span>
                      </span>
                    </a>
                    {peutGerer && <GestionRessource ressource={ressource} />}
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}

        {peutGerer && ressources && (
          <section className={styles.ajout} aria-labelledby="titre-ajout">
            <h2 id="titre-ajout" className={styles.titreGroupe}>
              Ajouter un lien
            </h2>
            <form action={ajouterRessource} className={styles.formulaire}>
              <ChampsRessource prefixe="nouvelle" />
              <button type="submit" className={styles.enregistrer}>
                Ajouter le lien
              </button>
            </form>
          </section>
        )}
      </div>
    </>
  );
}

// L'icône d'un lien, déduite de son adresse (lib/icone-ressource.js) :
// les logos de Drive et d'Instagram, sinon une icône au trait colorée.
const TRAITS = { document: "document", site: "globe", lien: "ressources" };

function IconeRessource({ url, titre }) {
  const sorte = iconeRessource(url, titre);
  return (
    <span className={styles.icone} data-sorte={sorte} aria-hidden="true">
      {sorte === "drive" || sorte === "instagram" ? (
        <Image src={`/icones/${sorte}.png`} alt="" width={24} height={24} />
      ) : (
        <Icone nom={TRAITS[sorte]} />
      )}
    </span>
  );
}

// Modifier ou supprimer un lien (direction), replié sous le lien.
function GestionRessource({ ressource }) {
  return (
    <details className={styles.gestion}>
      <summary>Modifier ou supprimer</summary>
      <div className={styles.gestionContenu}>
        <form action={modifierRessource} className={styles.formulaire}>
          <input type="hidden" name="id_ressource" value={ressource.id_ressource} />
          <ChampsRessource prefixe={ressource.id_ressource} ressource={ressource} />
          <button type="submit" className={styles.enregistrer}>
            Enregistrer
          </button>
        </form>
        <form action={supprimerRessource}>
          <input type="hidden" name="id_ressource" value={ressource.id_ressource} />
          <button type="submit" className={styles.supprimer}>
            Supprimer ce lien
          </button>
        </form>
      </div>
    </details>
  );
}

// Les champs d'un lien. « prefixe » rend les identifiants uniques : la
// page contient plusieurs formulaires.
function ChampsRessource({ prefixe, ressource = null }) {
  return (
    <>
      <div className={styles.champ}>
        <label htmlFor={`${prefixe}-titre`} className={styles.libelle}>
          Titre
        </label>
        <input
          id={`${prefixe}-titre`}
          name="titre"
          type="text"
          maxLength={100}
          defaultValue={ressource?.titre}
          placeholder="Drive de Supernova"
          autoComplete="off"
          required
        />
      </div>

      <div className={styles.champ}>
        <label htmlFor={`${prefixe}-url`} className={styles.libelle}>
          Adresse
        </label>
        <input
          id={`${prefixe}-url`}
          name="url"
          type="url"
          inputMode="url"
          maxLength={2000}
          defaultValue={ressource?.url}
          placeholder="https://…"
          autoComplete="off"
          required
        />
        <p className={styles.aide}>Collez l&apos;adresse complète, qui commence par https://.</p>
      </div>

      <div className={styles.champ}>
        <label htmlFor={`${prefixe}-categorie`} className={styles.libelle}>
          Catégorie
        </label>
        <select
          id={`${prefixe}-categorie`}
          name="categorie"
          defaultValue={ressource?.categorie ?? "DOCUMENTS"}
        >
          {Object.entries(CATEGORIES).map(([valeur, libelle]) => (
            <option key={valeur} value={valeur}>
              {libelle}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.champ}>
        <label htmlFor={`${prefixe}-description`} className={styles.libelle}>
          Description (facultatif)
        </label>
        <textarea
          id={`${prefixe}-description`}
          name="description"
          rows={2}
          maxLength={300}
          defaultValue={ressource?.description ?? ""}
        />
      </div>
    </>
  );
}
