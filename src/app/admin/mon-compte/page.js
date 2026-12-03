import { Suspense } from "react";
import { verifierAccesAdmin } from "@/lib/acces-admin";
import { lireMonProfil } from "@/services/profil";
import { libelleFonction, titrePrincipal } from "@/lib/profil";
import { LIBELLES_NIVEAU } from "@/lib/droits";
import { dateLongue } from "@/lib/dates";
import FormulaireMonMotDePasse from "@/components/admin/FormulaireMonMotDePasse";
import styles from "../admin.module.css";
import compte from "./MonCompte.module.css";

export const metadata = {
  title: "Mon compte — Espace équipe",
};

// Mon compte : ce que l'espace équipe sait de moi (fonctions, département,
// droits) et le changement de mot de passe.
export default function PageMonCompte() {
  return (
    <div className={`conteneur ${styles.page}`}>
      <Suspense fallback={<p className={styles.chargement}>Chargement…</p>}>
        <MonCompte />
      </Suspense>
    </div>
  );
}

async function MonCompte() {
  // Contrôle d'accès avant toute lecture (redirige si refusé).
  const { supabase, email, niveau } = await verifierAccesAdmin();
  const profil = await lireMonProfil(supabase);

  return (
    <>
      <header className={styles.entete}>
        <div className={styles.titres}>
          <p className="annotation">Espace équipe</p>
          <h1 className={styles.titre}>Mon compte</h1>
        </div>
      </header>

      <div className={compte.grille}>
        <section className={compte.carte} aria-labelledby="titre-profil">
          <h2 id="titre-profil" className={compte.titreCarte}>
            {profil ? `${profil.prenom} ${profil.nom}` : "Mon profil"}
          </h2>
          <dl className={compte.details}>
            <div>
              <dt>Email de connexion</dt>
              <dd>{email}</dd>
            </div>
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
                <dd>{profil.departement ?? "Aucun pour le moment"}</dd>
              </div>
            )}
            <div>
              <dt>Droits dans l&apos;espace équipe</dt>
              <dd>{LIBELLES_NIVEAU[niveau] ?? "—"}</dd>
            </div>
          </dl>
          <p className={compte.note}>
            Une erreur ? Les fonctions et les départements sont attribués par la direction :
            adressez-vous au Président ou au Chief Supervisor.
          </p>
        </section>

        <section className={compte.carte} aria-labelledby="titre-mot-de-passe">
          <h2 id="titre-mot-de-passe" className={compte.titreCarte}>
            Changer mon mot de passe
          </h2>
          <FormulaireMonMotDePasse />
        </section>
      </div>
    </>
  );
}
