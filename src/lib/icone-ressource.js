// L'icône d'un lien utile, déduite de son adresse (rien de plus dans la base) :
//   instagram  instagram.com
//   document   tout lien dont le titre parle de « charte » (icône rouge clair)
//   drive      un dossier Google Drive (drive.google.com/drive/folders/…)
//   document   un fichier Drive, un document Google Docs, Sheets, Slides…
//   site       le site de Supernova
//   lien       tout le reste
export function iconeRessource(url, titre = "") {
  let adresse;
  try {
    adresse = new URL(url);
  } catch {
    return "lien";
  }
  const hote = adresse.hostname.replace(/^www\./, "");

  if (hote === "instagram.com") return "instagram";
  // ponytail: repérée au titre ; une colonne « icône » si d'autres exceptions arrivent.
  if (/charte/i.test(titre)) return "document";
  if (hote === "drive.google.com" && adresse.pathname.includes("/folders/")) return "drive";
  if (hote === "drive.google.com" || hote === "docs.google.com") return "document";
  // ponytail: « supernova » dans le nom suffit pour reconnaître le site ; à
  // remplacer par le domaine exact s'il arrive un autre site « supernova ».
  if (hote.includes("supernova")) return "site";
  return "lien";
}
