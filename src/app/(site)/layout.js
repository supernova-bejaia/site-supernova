import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";

// Gabarit du site public : menu en haut, pied de page en bas.
//
// Le dossier « (site) » est un groupe de pages : ses parenthèses ne
// comptent pas dans l'adresse (/rejoindre reste /rejoindre). Il sert
// seulement à donner ce gabarit aux pages publiques, et pas à l'espace
// membre (/admin), qui a le sien.
export default function LayoutSite({ children }) {
  return (
    <>
      <Header />
      <main>{children}</main>
      <Footer />
    </>
  );
}
