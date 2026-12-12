"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Logo from "@/components/layout/Logo";
import { seDeconnecter } from "@/actions/authentification";
import { titrePrincipal } from "@/lib/profil";
import Icone from "./Icone";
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
// Les liens utiles du collectif (site, Drive, Instagram…) sont dans
// « Ressources utiles » : on les ouvre sans quitter l'espace équipe.
//
// prefetch={false} : ces pages dépendent de la session ; le navigateur ne
// les charge pas à l'avance et n'en garde donc pas de version périmée.
const PAGES = [
  { href: "/admin", libelle: "Tableau de bord", court: "Accueil", icone: "accueil" },
  { href: "/admin/evenements", libelle: "Événements", icone: "evenements" },
  { href: "/admin/contacts", libelle: "Contacts", icone: "contacts" },
  { href: "/admin/equipe", libelle: "Équipe", icone: "equipe" },
  // La vie de l'équipe : interne, sans lien avec les événements.
  { href: "/admin/sorties", libelle: "Sorties", icone: "lieu" },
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

const PAGES_SANS_MENU = ["/admin/connexion", "/admin/reset-password", "/admin/invitation"];

const AJOUTS = [
  { href: "/admin/contacts/nouveau", libelle: "Un contact", aide: "Moins d'une minute, pensé pour le téléphone" },
  { href: "/admin/evenements/nouveau", libelle: "Un événement", aide: "En brouillon : invisible tant qu'il n'est pas publié" },
  { href: "/admin/articles/nouveau", libelle: "Un article", aide: "Un brouillon, publié ensuite par un Head of" },
  { href: "/admin/sorties/idee", libelle: "Une idée de sortie", aide: "Pour l'équipe : un titre suffit" },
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

  // Les pages de connexion, de nouveau mot de passe et d'invitation n'ont pas
  // de navigation : on n'est pas encore entré.
  if (PAGES_SANS_MENU.includes(chemin)) return null;

  const pages = PAGES.filter((page) => !page.niveauMin || (profil?.niveau ?? 0) >= page.niveauMin);
  const autres = [...pages.filter((page) => !DANS_LA_BARRE.includes(page.href)), MON_COMPTE];
  const lien = (page, classe, libelle = page.libelle) => (
    <Link
      href={page.href}
      prefetch={false}
      className={classe}
      aria-current={estActuelle(chemin, page.href) ? "page" : undefined}
    >
      <Icone nom={page.icone} className={styles.icone} />
      {libelle}
    </Link>
  );
  // « Paramètres » : le thème, les sources, le retour au site et la
  // déconnexion, rangés derrière un seul bouton.
  const parametres = (
    <details className={styles.parametres} data-menu-equipe="">
      <summary className={styles.lien}>
        <Icone nom="parametres" className={styles.icone} />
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
            <Icone nom="sortie" className={styles.icone} />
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
            <Icone nom="menu" className={styles.icone} />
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
