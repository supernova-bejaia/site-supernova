// Préférences d'affichage de l'espace équipe, gardées dans ce navigateur
// (rien n'est envoyé au serveur) : le thème, sombre (par défaut) ou clair,
// et les étiquettes « D'où viennent les données ? ».
//
// Elles sont posées sur le cadre de l'espace équipe (data-theme,
// data-sources). SCRIPT_PREFERENCES les applique avant le premier
// affichage, pour éviter un éclair de la mauvaise couleur ; le bouton et la
// case de PreferencesEquipe.js les changent ensuite.

export const ID_ESPACE = "espace-equipe";
export const CLE_THEME = "supernova-theme";
export const CLE_SOURCES = "supernova-sources";

// Exécuté tout de suite, en premier enfant du cadre (voir admin/layout.js).
// Il marque aussi les pages sans menu (connexion, mot de passe, invitation) :
// data-connexion. Ainsi, dès le premier affichage, les autres pages
// réservent la place du menu qui va arriver (Espace.module.css).
export const SCRIPT_PREFERENCES = `try{var e=document.currentScript.parentNode;var c=location.pathname;if(c.indexOf("/admin/connexion")===0||c.indexOf("/admin/reset-password")===0||c.indexOf("/admin/invitation")===0)e.dataset.connexion="";var s=localStorage;e.dataset.theme=s.getItem("${CLE_THEME}")==="clair"?"clair":"sombre";if(s.getItem("${CLE_SOURCES}")==="1")e.dataset.sources=""}catch(_){}`;
