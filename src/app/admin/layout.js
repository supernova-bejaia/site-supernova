import { Suspense } from "react";
import EnregistrementApplication from "@/components/admin/EnregistrementApplication";
import NavigationEquipe from "@/components/admin/NavigationEquipe";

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

// La barre de navigation lit l'adresse de la page : elle est isolée dans
// <Suspense>, comme le demande Next.js pour les adresses dynamiques.
export default function LayoutAdmin({ children }) {
  return (
    <>
      <Suspense fallback={null}>
        <NavigationEquipe />
      </Suspense>
      <main>{children}</main>
      <EnregistrementApplication />
    </>
  );
}
