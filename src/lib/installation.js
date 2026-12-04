"use client";

import { noterApplicationInstallee } from "@/actions/application";

// Proposition d'installation de l'application « Espace équipe ».
//
// Chrome (Android) annonce qu'une application est installable par
// l'événement « beforeinstallprompt », souvent dès le chargement de la page,
// avant même l'affichage du bouton. On le capte donc ici, au plus tôt
// (ce fichier est chargé par toutes les pages de l'espace équipe), et on le
// garde pour le bouton d'installation du tableau de bord.

let invitation = null;
const abonnes = new Set();
const prevenir = () => abonnes.forEach((rappel) => rappel());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (evenement) => {
    // On garde la main : l'installation se proposera depuis notre bouton.
    evenement.preventDefault();
    invitation = evenement;
    prevenir();
  });
  window.addEventListener("appinstalled", () => {
    invitation = null;
    memoriserInstallation();
    prevenir();
  });
}

// L'application est-elle installée ? Retenu dans ce navigateur, et sur le
// compte (voir actions/application.js) : le bouton « Installer
// l'application » ne revient pas une fois l'installation faite.
const CLE_INSTALLEE = "supernova-application-installee";

export function installationMemorisee() {
  try {
    return localStorage.getItem(CLE_INSTALLEE) === "1";
  } catch {
    return false;
  }
}

// Retenu dans ce navigateur seulement une fois le compte prévenu : sans
// session (écran de connexion), on réessaie à la page suivante.
export function memoriserInstallation() {
  if (installationMemorisee()) return;
  noterApplicationInstallee()
    .then((retenu) => {
      if (retenu) localStorage.setItem(CLE_INSTALLEE, "1");
    })
    .catch(() => {});
}

export function abonnerInvitation(rappel) {
  abonnes.add(rappel);
  return () => abonnes.delete(rappel);
}

export function lireInvitation() {
  return invitation;
}

// Ouvre la fenêtre d'installation du téléphone. Renvoie vrai si la
// personne a accepté. L'invitation ne sert qu'une fois.
export async function proposerInstallation() {
  if (!invitation) return false;
  const enCours = invitation;
  invitation = null;
  enCours.prompt();
  const { outcome } = await enCours.userChoice;
  if (outcome === "accepted") memoriserInstallation();
  prevenir();
  return outcome === "accepted";
}
