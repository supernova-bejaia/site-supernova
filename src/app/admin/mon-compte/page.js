import { Suspense } from "react";
import { verifierAccesAdmin } from "@/lib/acces-admin";
import { lireMonProfil } from "@/services/profil";
import { libelleFonction, titrePrincipal } from "@/lib/profil";
import { LIBELLES_NIVEAU } from "@/lib/droits";
import { dateLongue } from "@/lib/dates";
import FormulaireMonMotDePasse from "@/components/admin/FormulaireMonMotDePasse";
import MesInformations from "@/components/admin/MesInformations";
import styles from "../admin.module.css";
import compte from "@/components/admin/MonCompte.module.css";

export const metadata = {
  title: "Mon compte — Espace équipe",
};

// Mon compte : qui je suis dans l'équipe (fonctions, département, droits),
// mes informations (modifiables par moi), et la connexion (mot de passe).
export default function PageMonCompte() {
  return (
    <div className={`conteneur ${styles.page}`}>
      <Suspense fallback={<p className={styles.chargement}>Chargement…</p>}>
        <MonCompte />
      </Suspense>
    </div>
  );
}

// Initiales affichées dans la pastille : « Prénom Nom » → « PN ».
function initiales(profil) {
  return [profil?.prenom, profil?.nom]
    .map((mot) => (mot ?? "").trim().charAt(0).toUpperCase())
    .join("");
}

async function MonCompte() {
  // Contrôle d'accès avant toute lecture (redirige si refusé).
  const { supabase, email, niveau } = await verifierAccesAdmin();
  const profil = await lireMonProfil(supabase);

  return (
    <>
      {/* ---------- Carte d'identité ---------- */}
      <header className={compte.identite}>
        <span className={compte.pastille} aria-hidden="true">
          {initiales(profil) || "?"}
        </span>
        <div className={compte.identiteTexte}>
          <p className="annotation">Mon compte</p>
          <h1 className={compte.nom}>{profil ? `${profil.prenom} ${profil.nom}` : "Mon compte"}</h1>
          {profil && (
            <p className={compte.sousTitre}>
              {titrePrincipal(profil)}
              {profil.departement && <span> · {profil.departement}</span>}
            </p>
          )}
        </div>
      </header>

      <div className={compte.grille}>
        {/* ---------- Mes informations ---------- */}
        <section className={compte.carte} aria-labelledby="titre-infos">
          <h2 id="titre-infos" className={compte.titreCarte}>
            Mes informations
          </h2>
          {profil ? (
            <MesInformations infos={profil} />
          ) : (
            <p className={compte.note}>Votre fiche n&apos;a pas pu être chargée. Rechargez la page dans un instant.</p>
          )}
        </section>

        <div className={compte.colonne}>
          {/* ---------- Mon rôle ---------- */}
          <section className={compte.carte} aria-labelledby="titre-role">
            <h2 id="titre-role" className={compte.titreCarte}>
              Mon rôle dans l&apos;équipe
            </h2>
            <dl className={compte.details}>
              {profil && (
                <div>
                  <dt>{profil.fonctions.length > 1 ? "Fonctions" : "Fonction"}</dt>
                  <dd>
                    {profil.fonctions.length ? (
                      <ul className={compte.fonctions}>
                        {profil.fonctions.map((fonction) => (
                          <li key={`${fonction.libelle}-${fonction.departement}-${fonction.debut}`}>
                            {libelleFonction(fonction)}{" "}
                            <span className={compte.depuis}>depuis le {dateLongue(fonction.debut)}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      titrePrincipal(profil)
                    )}
                  </dd>
                </div>
              )}
              {profil && (
                <div>
                  <dt>Département</dt>
                  <dd className={profil.departement ? undefined : compte.vide}>
                    {profil.departement ?? "Aucun pour le moment"}
                  </dd>
                </div>
              )}
              <div>
                <dt>Droits dans l&apos;espace équipe</dt>
                <dd>
                  <span className={compte.badge} data-niveau={niveau}>
                    {LIBELLES_NIVEAU[niveau] ?? "—"}
                  </span>
                </dd>
              </div>
            </dl>
            <p className={compte.note}>
              Les fonctions et les départements sont attribués par la direction : en cas d&apos;erreur,
              adressez-vous au Président ou au Chief Supervisor.
            </p>
          </section>

          {/* ---------- Connexion ---------- */}
          <section className={compte.carte} aria-labelledby="titre-connexion">
            <h2 id="titre-connexion" className={compte.titreCarte}>
              Connexion
            </h2>
            <dl className={compte.details}>
              <div>
                <dt>Email de connexion</dt>
                <dd>{email}</dd>
              </div>
            </dl>
            <FormulaireMonMotDePasse />
          </section>
        </div>
      </div>
    </>
  );
}
