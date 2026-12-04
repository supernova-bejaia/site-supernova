"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Logo from "@/components/layout/Logo";
import { seDeconnecter } from "@/actions/authentification";
import { titrePrincipal } from "@/lib/profil";
import PreferencesEquipe from "./PreferencesEquipe";
import styles from "./NavigationEquipe.module.css";

// Menu de l'espace équipe, sur toutes ses pages (sauf la connexion). Il
// remplace le menu du site public : on sait toujours qu'on est dans
// l'espace équipe, on peut toujours revenir à l'accueil de l'espace ou à
// l'un des outils, retourner au site public et se déconnecter.
//
//   Ordinateur : un rail à gauche, avec tous les outils ; en bas, mon
//                compte et « Paramètres » (thème, sources, retour au site,
//                déconnexion).
//   Téléphone  : le logo en haut ; une barre en bas, à portée de pouce :
//                Accueil, Événements, « + » (ajouter), Contacts, « Plus »
//                (les autres outils, mon compte et « Paramètres »).
// Les liens utiles de l'association (site, Drive, Instagram…) sont dans
// « Ressources utiles » : on les ouvre sans quitter l'espace équipe.
//
// prefetch={false} : ces pages dépendent de la session ; le navigateur ne
// les charge pas à l'avance et n'en garde donc pas de version périmée.
const PAGES = [
  { href: "/admin", libelle: "Tableau de bord", court: "Accueil", icone: "accueil" },
  { href: "/admin/evenements", libelle: "Événements", icone: "evenements" },
  { href: "/admin/contacts", libelle: "Contacts", icone: "contacts" },
  { href: "/admin/equipe", libelle: "Équipe", icone: "equipe" },
  { href: "/admin/articles", libelle: "Articles", icone: "articles" },
  { href: "/admin/qr-codes", libelle: "QR codes", icone: "qr" },
  // L'annuaire (Noyau et Orbite) : Head of et plus.
  { href: "/admin/personnes", libelle: "Annuaire", icone: "annuaire", niveauMin: 2 },
  { href: "/admin/ressources", libelle: "Ressources utiles", icone: "ressources" },
];
const MON_COMPTE = { href: "/admin/mon-compte", libelle: "Mon compte", icone: "compte" };
// Sur téléphone, ces pages ont leur bouton dans la barre du bas ; les
// autres sont dans « Plus ».
const DANS_LA_BARRE = ["/admin", "/admin/evenements", "/admin/contacts"];

const AJOUTS = [
  { href: "/admin/contacts/nouveau", libelle: "Un contact", aide: "Moins d'une minute, pensé pour le téléphone" },
  { href: "/admin/evenements/nouveau", libelle: "Un événement", aide: "En brouillon : invisible tant qu'il n'est pas publié" },
  { href: "/admin/articles/nouveau", libelle: "Un article", aide: "Un brouillon, publié ensuite par un Head of" },
];

const estActuelle = (chemin, href) => (href === "/admin" ? chemin === "/admin" : chemin.startsWith(href));

// profil : le compte connecté (prénom, fonctions…), lu sur le serveur par
// EnteteEquipe ; null si inconnu.
export default function NavigationEquipe({ profil }) {
  const chemin = usePathname();
  // Les menus (« + » et « Plus » du téléphone, « Paramètres ») se ferment
  // quand on change de page, quand on touche ailleurs, et l'un quand on
  // ouvre l'autre.
  useEffect(() => {
    const menus = () => document.querySelectorAll("[data-menu-equipe]");
    menus().forEach((menu) => (menu.open = false));
    function fermerAilleurs(evenement) {
      menus().forEach((menu) => {
        if (!menu.contains(evenement.target)) menu.open = false;
      });
    }
    document.addEventListener("pointerdown", fermerAilleurs);
    return () => document.removeEventListener("pointerdown", fermerAilleurs);
  }, [chemin]);

  // Les pages de connexion et de nouveau mot de passe n'ont pas de
  // navigation : on n'est pas encore entré.
  if (chemin === "/admin/connexion" || chemin === "/admin/reset-password") return null;

  const pages = PAGES.filter((page) => !page.niveauMin || (profil?.niveau ?? 0) >= page.niveauMin);
  const autres = [...pages.filter((page) => !DANS_LA_BARRE.includes(page.href)), MON_COMPTE];
  const lien = (page, classe, libelle = page.libelle) => (
    <Link
      href={page.href}
      prefetch={false}
      className={classe}
      aria-current={estActuelle(chemin, page.href) ? "page" : undefined}
    >
      <Icone nom={page.icone} />
      {libelle}
    </Link>
  );
  // « Paramètres » : le thème, les sources, le retour au site et la
  // déconnexion, rangés derrière un seul bouton.
  const parametres = (
    <details className={styles.parametres} data-menu-equipe="">
      <summary className={styles.lien}>
        <Icone nom="parametres" />
        Paramètres
      </summary>
      <div className={styles.listeParametres}>
        <PreferencesEquipe />
        <Link href="/" className={styles.lien}>
          <span className={styles.flecheRetour} aria-hidden="true">
            ←
          </span>
          Retour au site
        </Link>
        <form action={seDeconnecter}>
          <button type="submit" className={styles.lien}>
            <Icone nom="sortie" />
            Se déconnecter
          </button>
        </form>
      </div>
    </details>
  );

  return (
    <>
      <header className={styles.rail}>
        <Link href="/admin" prefetch={false} className={styles.marque}>
          <Logo className="logo-sombre" />
          <Logo variante="noir" className="logo-clair" />
          <span className={styles.etiquette}>
            {profil ? `${profil.prenom} · ${titrePrincipal(profil)}` : "Espace équipe"}
          </span>
        </Link>

        <nav className={styles.navigation} aria-label="Espace équipe">
          <ul className={styles.liens}>
            {pages.map((page) => (
              <li key={page.href}>{lien(page, styles.lien)}</li>
            ))}
          </ul>
        </nav>

        <div className={styles.pied}>
          {lien(MON_COMPTE, styles.lien, profil ? `${profil.prenom} ${profil.nom ?? ""}`.trim() : MON_COMPTE.libelle)}
          {parametres}
        </div>
      </header>

      {/* Téléphone (la classe globale sert à Espace.module.css). */}
      <nav className={`barre-bas-equipe ${styles.barreBas}`} aria-label="Espace équipe">
        {lien(pages[0], styles.onglet, pages[0].court)}
        {lien(pages[1], styles.onglet)}

        <details className={styles.menu} data-menu-equipe="">
          <summary className={styles.plus} aria-label="Ajouter">
            +
          </summary>
          <div className={styles.feuille}>
            <p className="annotation">Ajouter</p>
            {AJOUTS.map((ajout) => (
              <Link key={ajout.href} href={ajout.href} prefetch={false} className={styles.choix}>
                <strong>{ajout.libelle}</strong>
                <span>{ajout.aide}</span>
              </Link>
            ))}
          </div>
        </details>

        {lien(pages[2], styles.onglet)}

        <details className={styles.menu} data-menu-equipe="">
          <summary
            className={styles.onglet}
            aria-current={autres.some((page) => estActuelle(chemin, page.href)) ? "page" : undefined}
          >
            <Icone nom="menu" />
            Plus
          </summary>
          <div className={`${styles.feuille} ${styles.feuilleDroite}`}>
            {autres.map((page) => (
              <span key={page.href}>{lien(page, styles.lien)}</span>
            ))}
            <hr className={styles.separation} />
            {parametres}
          </div>
        </details>
      </nav>
    </>
  );
}

// Icônes au trait, dessinées pour ce menu.
const TRACES = {
  accueil: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  evenements: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  contacts: (
    <>
      <path d="M4 4h13a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z" />
      <circle cx="12" cy="10" r="3" />
      <path d="M7.5 17c1-2 2.6-3 4.5-3s3.5 1 4.5 3" />
    </>
  ),
  equipe: (
    <>
      <circle cx="12" cy="12" r="2" />
      <circle cx="12" cy="12" r="9" />
      <circle cx="19" cy="6" r="1.5" />
    </>
  ),
  articles: <path d="M5 3h10l4 4v14H5zM9 12h6M9 16h6" />,
  qr: <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2" />,
  annuaire: <path d="M4 4h16v16H4zM4 9h16M9 9v11" />,
  ressources: <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />,
  compte: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
    </>
  ),
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  sortie: <path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" />,
  parametres: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </>
  ),
};

function Icone({ nom }) {
  return (
    <svg
      className={styles.icone}
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {TRACES[nom]}
    </svg>
  );
}
