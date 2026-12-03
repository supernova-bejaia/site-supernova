"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Logo from "@/components/layout/Logo";
import { seDeconnecter } from "@/actions/authentification";
import { titrePrincipal } from "@/lib/profil";
import styles from "./NavigationEquipe.module.css";

// En-tête de l'espace équipe, en haut de toutes ses pages (sauf la
// connexion). Il remplace le menu du site public, qui n'apparaît pas ici :
// on sait toujours qu'on est dans l'espace équipe, on peut toujours revenir
// à l'accueil de l'espace ou à l'un des outils, et se déconnecter.
// Les liens utiles de l'association (site, Drive, Instagram…) sont dans
// « Ressources utiles » : on les ouvre sans quitter l'espace équipe.
//
// prefetch={false} : ces pages dépendent de la session ; le navigateur ne
// les charge pas à l'avance et n'en garde donc pas de version périmée.
const PAGES = [
  { href: "/admin/mon-compte", libelle: "Mon compte" },
  { href: "/admin", libelle: "Tableau de bord" },
  { href: "/admin/evenements", libelle: "Événements" },
  { href: "/admin/equipe", libelle: "Équipe" },
  { href: "/admin/contacts", libelle: "Contacts" },
  { href: "/admin/articles", libelle: "Articles" },
  // L'annuaire (Noyau et Orbite) : Head of et plus.
  { href: "/admin/personnes", libelle: "Annuaire", niveauMin: 2 },
  { href: "/admin/ressources", libelle: "Ressources utiles" },
];

// profil : le compte connecté (prénom, fonctions…), lu sur le serveur par
// EnteteEquipe ; null si inconnu.
export default function NavigationEquipe({ profil }) {
  const chemin = usePathname();

  // Les pages de connexion et de nouveau mot de passe n'ont pas de
  // navigation : on n'est pas encore entré.
  if (chemin === "/admin/connexion" || chemin === "/admin/reset-password") return null;

  return (
    <header className={styles.barre}>
      <div className={`conteneur ${styles.contenu}`}>
        <Link href="/admin" prefetch={false} className={styles.marque}>
          <Logo />
          <span className={styles.etiquette}>
            {profil ? `${profil.prenom} · ${titrePrincipal(profil)}` : "Espace équipe"}
          </span>
        </Link>

        <div className={styles.actions}>
          <form action={seDeconnecter}>
            <button type="submit" className={styles.deconnexion}>
              Se déconnecter
            </button>
          </form>
        </div>

        <nav className={styles.navigation} aria-label="Espace équipe">
          <ul className={styles.liens}>
            {PAGES.filter((page) => !page.niveauMin || (profil?.niveau ?? 0) >= page.niveauMin).map((page) => {
              const actuelle =
                page.href === "/admin" ? chemin === "/admin" : chemin.startsWith(page.href);
              return (
                <li key={page.href}>
                  <Link
                    href={page.href}
                    prefetch={false}
                    className={styles.lien}
                    aria-current={actuelle ? "page" : undefined}
                  >
                    {page.libelle}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </header>
  );
}
