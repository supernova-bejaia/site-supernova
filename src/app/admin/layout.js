import { Suspense } from "react";
import EnregistrementApplication from "@/components/admin/EnregistrementApplication";
import EnteteEquipe from "@/components/admin/EnteteEquipe";
import { ID_ESPACE, SCRIPT_PREFERENCES } from "@/lib/preferences-equipe";
import styles from "@/components/admin/Espace.module.css";

// Espace équipe : jamais indexé par les moteurs de recherche.
//
// « manifest » et « appleWebApp » : installé (bouton du tableau de bord),
// l'espace équipe devient une application « Supernova », qui s'ouvre en
// plein écran sur le tableau de bord (public/carnet/manifest.webmanifest).
// Pas de mode hors ligne.
export const metadata = {
  title: "Espace équipe",
  robots: { index: false, follow: false },
  manifest: "/carnet/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Supernova",
    statusBarStyle: "black",
  },
};

// Le cadre porte le thème (sombre ou clair) et l'affichage des sources :
// le petit script les lit dans ce navigateur avant le premier affichage
// (d'où suppressHydrationWarning : ces attributs ne viennent pas du
// serveur).
//
// L'en-tête lit la session et l'adresse de la page : il est isolé dans
// <Suspense>, comme le demande Next.js pour ce qui est dynamique.
export default function LayoutAdmin({ children }) {
  return (
    <div id={ID_ESPACE} className={styles.espace} data-theme="sombre" suppressHydrationWarning>
      <script dangerouslySetInnerHTML={{ __html: SCRIPT_PREFERENCES }} />
      <Suspense fallback={null}>
        <EnteteEquipe />
      </Suspense>
      <main className={styles.contenu}>{children}</main>
      <EnregistrementApplication />
    </div>
  );
}
