import Image from "next/image";
import styles from "./Logo.module.css";

// Logo officiel (Brand Official / Supernova Logo.png) : le mot SUPERNOVA
// en blanc, avec la comète rouge à la place du O. Fond transparent.
export default function Logo({ taille = "normale", prioritaire = false }) {
  const classe = taille === "grande" ? `${styles.logo} ${styles.grande}` : styles.logo;

  return (
    <Image
      src="/marque/logo-supernova-blanc.png"
      alt="Supernova"
      width={1537}
      height={195}
      // Largeur affichée (Logo.module.css : 18 px de haut, 22 px dès
      // 900 px de large) : le navigateur télécharge une version à cette
      // taille, et non le fichier d'origine en 1537 px.
      sizes={taille === "grande" ? "(min-width: 700px) 640px, 100vw" : "(min-width: 900px) 174px, 142px"}
      className={classe}
      priority={prioritaire}
    />
  );
}
