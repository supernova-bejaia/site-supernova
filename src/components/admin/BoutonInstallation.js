"use client";

import { useState, useSyncExternalStore } from "react";
import {
  abonnerInvitation,
  installationMemorisee,
  lireInvitation,
  proposerInstallation,
} from "@/lib/installation";
import styles from "./BoutonInstallation.module.css";

// L'espace équipe est-il déjà installé, et sommes-nous sur iPhone ?
// Lu dans le navigateur seulement (« serveur » pendant le rendu serveur).
function lireEnvironnement() {
  const installee =
    window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  if (installee) return "installee";
  if (installationMemorisee()) return "memorisee";
  const iphone =
    /iphone|ipad|ipod/i.test(window.navigator.userAgent) ||
    (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);
  return iphone ? "iphone" : "autre";
}

const neRienEcouter = () => () => {};

// Bouton « Installer l'application », sur le tableau de bord.
//
// Installe l'espace équipe comme une application (icône sur l'écran
// d'accueil ou le bureau, ouverture en plein écran) :
//   - Chrome, Edge, Samsung Internet (téléphone ou ordinateur) : le bouton
//     ouvre directement la fenêtre d'installation, dès que le navigateur
//     la propose ;
//   - iPhone : Apple ne laisse pas un site lancer l'installation ; le
//     bouton montre les gestes à faire dans Safari.
// Rien ne s'affiche si le navigateur ne permet pas l'installation, ou si
// l'application est déjà installée : on y est, ou elle a été installée sur
// l'un des appareils du compte (dejaInstallee, lu sur le serveur) ou depuis
// ce navigateur. Exception : si Chrome propose quand même l'installation,
// c'est que l'application a été désinstallée, et le bouton revient.
export default function BoutonInstallation({ dejaInstallee = false }) {
  const environnement = useSyncExternalStore(neRienEcouter, lireEnvironnement, () => "serveur");
  const invitation = useSyncExternalStore(abonnerInvitation, lireInvitation, () => null);
  const [installee, setInstallee] = useState(false);
  const [aideOuverte, setAideOuverte] = useState(false);

  async function installer() {
    if (await proposerInstallation()) setInstallee(true);
  }

  if (installee || environnement === "installee" || environnement === "serveur") return null;
  if (!invitation && (dejaInstallee || environnement === "memorisee")) return null;
  const iphone = environnement === "iphone";
  if (!invitation && !iphone) return null;

  return (
    <div className={styles.installation}>
      {invitation ? (
        <button type="button" className="bouton bouton-secondaire" onClick={installer}>
          Installer l&apos;application
        </button>
      ) : (
        <button
          type="button"
          className="bouton bouton-secondaire"
          aria-expanded={aideOuverte}
          onClick={() => setAideOuverte(!aideOuverte)}
        >
          Installer l&apos;application
        </button>
      )}

      {iphone && aideOuverte && (
        <ol className={styles.aide}>
          <li>
            Dans Safari, touchez <strong>Partager</strong> (le carré avec une flèche vers le haut).
          </li>
          <li>
            Choisissez <strong>Sur l&apos;écran d&apos;accueil</strong>, puis <strong>Ajouter</strong>.
          </li>
          <li>Ouvrez l&apos;icône « Supernova » et connectez-vous une première fois.</li>
        </ol>
      )}
    </div>
  );
}
