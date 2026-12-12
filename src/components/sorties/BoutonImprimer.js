"use client";

// Ouvre la fenêtre d'impression, où l'on peut aussi enregistrer en PDF.
export default function BoutonImprimer() {
  return (
    <button type="button" className="bouton" onClick={() => window.print()}>
      Imprimer ou enregistrer en PDF
    </button>
  );
}
