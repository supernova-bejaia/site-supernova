import Image from "next/image";
import styles from "./Logo.module.css";

// Logo officiel (Brand Official / Supernova Logo.png) : le mot SUPERNOVA
// en blanc, avec la comète rouge à la place du O. Fond transparent.
//
// variante="noir" : la version pour fond clair (Brand Official / Logo
// SUPERNOVA avec comète rouge.png), mot SUPERNOVA en noir. Sa comète
// dépasse un peu plus au-dessus du mot : elle est un peu plus haute.
export default function Logo({ taille = "normale", prioritaire = false, variante = "blanc", className = "" }) {
  const noir = variante === "noir";
  const classe = [styles.logo, taille === "grande" && styles.grande, noir && styles.noir, className]
    .filter(Boolean)
    .join(" ");

  return (
    <Image
      src={noir ? "/marque/logo-supernova-noir.png" : "/marque/logo-supernova-blanc.png"}
      alt="Supernova"
      width={1537}
      height={noir ? 226 : 195}
      // Largeur affichée (Logo.module.css : 18 px de haut, 22 px dès
      // 900 px de large) : le navigateur télécharge une version à cette
      // taille, et non le fichier d'origine en 1537 px.
      sizes={taille === "grande" ? "(min-width: 700px) 640px, 100vw" : "(min-width: 900px) 174px, 142px"}
      className={classe}
      priority={prioritaire}
    />
  );
}
