import { Suspense } from "react";
import { verifierAccesAdmin } from "@/lib/acces-admin";
import GenerateurQR from "@/components/admin/GenerateurQR";
import styles from "../admin.module.css";

export const metadata = {
  title: "QR codes — Espace équipe",
};

// Outil QR codes : ouvert à tout le Noyau. Aucune donnée lue ni écrite :
// le QR code est fabriqué dans le navigateur.
export default function PageQrCodes() {
  return (
    <div className={`conteneur ${styles.page}`}>
      <Suspense fallback={<p className={styles.chargement}>Chargement…</p>}>
        <QrCodes />
      </Suspense>
    </div>
  );
}

async function QrCodes() {
  // Contrôle d'accès (redirige si refusé).
  await verifierAccesAdmin();

  return (
    <>
      <header className={styles.entete}>
        <div className={styles.titres}>
          <p className="annotation">Outils</p>
          <h1 className={styles.titre}>QR codes</h1>
          <p className={styles.saison}>Collez un lien, récupérez un QR code aux couleurs de Supernova.</p>
        </div>
      </header>
      <GenerateurQR />
    </>
  );
}
