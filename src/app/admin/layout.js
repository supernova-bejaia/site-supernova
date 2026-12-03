import { Suspense } from "react";
import EnregistrementApplication from "@/components/admin/EnregistrementApplication";
import EnteteEquipe from "@/components/admin/EnteteEquipe";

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

// L'en-tête lit la session et l'adresse de la page : il est isolé dans
// <Suspense>, comme le demande Next.js pour ce qui est dynamique.
export default function LayoutAdmin({ children }) {
  return (
    <>
      <Suspense fallback={null}>
        <EnteteEquipe />
      </Suspense>
      <main>{children}</main>
      <EnregistrementApplication />
    </>
  );
}
