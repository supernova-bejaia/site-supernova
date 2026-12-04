"use client";

import { useEffect } from "react";
// Chargé ici, sur toutes les pages de l'espace équipe, pour capter au plus
// tôt la proposition d'installation du navigateur.
import { memoriserInstallation } from "@/lib/installation";

// Retient que l'application est installée quand on l'ouvre depuis son
// icône, et enregistre le service worker de l'application « Espace équipe »
// (public/sw.js), sur toutes les pages de l'espace équipe. Il ne met rien
// en cache : il permet seulement au navigateur de proposer l'installation.
//
// N'affiche rien.
export default function EnregistrementApplication() {
  useEffect(() => {
    // Ouverte en application (icône de l'écran d'accueil) : elle est donc
    // installée. Retenu une fois pour toutes, y compris pour ceux qui
    // l'avaient installée avant que le bouton ne le retienne.
    const enApplication =
      window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    if (enApplication) memoriserInstallation();

    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/admin" }).catch((erreur) => {
      console.error("Enregistrement de l'application impossible :", erreur.message);
    });
  }, []);

  return null;
}
