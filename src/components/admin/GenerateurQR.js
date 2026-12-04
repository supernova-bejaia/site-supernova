"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { COMETE } from "@/lib/marque";
import cadre from "./Espace.module.css";
import styles from "./GenerateurQR.module.css";

// Outil « QR codes » : on colle un lien, il ressort en QR code aux couleurs
// de Supernova. Tout se passe dans le navigateur : rien n'est envoyé ni
// enregistré ailleurs que dans ce navigateur (les derniers réglages).

const STYLES = { classique: "Classique", rouge: "Rouge", nuit: "Nuit" };
const FORMES = { square: "Carrés", rounded: "Arrondis", dots: "Points" };
const FORMATS = { qr: "QR seul", carte: "Carte avec titre" };
const CLE = "sn-qr";
const DEPART = {
  url: "https://www.instagram.com/supernova.bejaia",
  suivi: false,
  campagne: "",
  support: "",
  source: "",
  style: "classique",
  forme: "rounded",
  logo: true,
  format: "qr",
  titre: "Suis-nous sur Instagram",
  texte: "@supernova.bejaia",
};

const neRienEcouter = () => () => {};

// Les réglages dépendent de ce navigateur (derniers choix) : l'outil ne
// s'affiche qu'une fois la page arrivée dans le navigateur.
export default function GenerateurQR() {
  const navigateur = useSyncExternalStore(neRienEcouter, () => true, () => false);
  return (
    <>
      {/* Porte les couleurs du thème clair (Espace.module.css), lues par
          l'outil pour les styles sur fond blanc. Jamais affiché (style en
          ligne : la classe .espace l'emporterait sur « hidden »). */}
      <div id="couleurs-qr" className={cadre.espace} data-theme="clair" style={{ display: "none" }} />
      {navigateur ? <Generateur /> : <p className={styles.etat}>Chargement de l&apos;outil…</p>}
    </>
  );
}

// Couleurs des trois styles, lues dans les feuilles de style du projet :
// celles du site (globals.css) pour « Nuit », celles du thème clair de
// l'espace équipe pour le fond blanc.
function lirePalettes() {
  const lire = (element, nom) => getComputedStyle(element).getPropertyValue(nom).trim();
  const site = document.documentElement;
  const clair = document.getElementById("couleurs-qr");
  const blanc = lire(clair, "--fond-profond");
  const encre = lire(clair, "--blanc");
  const rouge = lire(site, "--rouge");
  return {
    classique: { fond: blanc, points: encre, coins: rouge, texte: encre, doux: lire(clair, "--texte-doux") },
    rouge: { fond: blanc, points: lire(clair, "--rouge"), coins: encre, texte: encre, doux: lire(clair, "--texte-doux") },
    nuit: { fond: lire(site, "--fond"), points: lire(site, "--blanc"), coins: rouge, texte: lire(site, "--blanc"), doux: lire(site, "--texte-doux") },
    comete: rouge,
  };
}

function lireReglages() {
  try {
    return { ...DEPART, ...JSON.parse(localStorage.getItem(CLE) || "{}") };
  } catch {
    return DEPART;
  }
}

// Le lien final, avec les paramètres de suivi (utm) s'ils sont demandés.
// null si le lien n'est pas valide.
function lienFinal(r) {
  let brut = r.url.trim();
  if (brut && !/^https?:\/\//i.test(brut)) brut = `https://${brut}`;
  let lien;
  try {
    lien = new URL(brut);
  } catch {
    return null;
  }
  if (r.suivi) {
    const parametres = { utm_campaign: r.campagne, utm_medium: r.support, utm_source: r.source };
    for (const [cle, valeur] of Object.entries(parametres)) {
      const propre = valeur
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      if (propre) lien.searchParams.set(cle, propre);
    }
  }
  return lien.toString();
}

const logoSvg = (couleur) =>
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480"><path fill="${couleur}" fill-rule="evenodd" d="${COMETE}"/></svg>`
  );

// Réglages de qr-code-styling. Avec la comète, la correction d'erreur la
// plus forte (H) : le QR reste lisible malgré le centre masqué.
function options(r, palettes, taille, lien, type = "canvas") {
  const p = palettes[r.style];
  return {
    width: taille,
    height: taille,
    type,
    data: lien,
    margin: Math.round(taille * 0.04),
    qrOptions: { errorCorrectionLevel: r.logo ? "H" : "Q" },
    dotsOptions: { type: r.forme, color: p.points },
    cornersSquareOptions: { type: r.forme === "square" ? "square" : "extra-rounded", color: p.coins },
    cornersDotOptions: { type: r.forme === "square" ? "square" : "dot", color: p.coins },
    backgroundOptions: { color: p.fond },
    image: r.logo ? logoSvg(palettes.comete) : undefined,
    // saveAsBlob: false : la comète est déjà une adresse data:, inutile que
    // la bibliothèque la relise par une requête réseau. Cette requête serait
    // bloquée par la politique de sécurité du contenu (connect-src 'self'),
    // et la bibliothèque attendrait alors sans fin : plus de QR code.
    imageOptions: {
      hideBackgroundDots: true,
      imageSize: 0.32,
      margin: Math.round(taille * 0.012),
      saveAsBlob: false,
    },
  };
}

async function blobQR(r, palettes, taille, lien, ext = "png") {
  const { default: QRCodeStyling } = await import("qr-code-styling");
  const qr = new QRCodeStyling(options(r, palettes, taille, lien, ext === "svg" ? "svg" : "canvas"));
  return qr.getRawData(ext);
}

// Carte à imprimer (1600 × 2080) : la comète et « SUPERNOVA », le QR, le
// titre et le petit texte, avec les polices du site.
async function carte(r, palettes, lien) {
  const p = palettes[r.style];
  const racine = getComputedStyle(document.documentElement);
  const titre = `${racine.getPropertyValue("--police-titre").trim()}, sans-serif`;
  const texte = `${racine.getPropertyValue("--police-texte").trim()}, sans-serif`;
  const W = 1600;
  const H = 2080;
  const toile = document.createElement("canvas");
  toile.width = W;
  toile.height = H;
  const x = toile.getContext("2d");
  try {
    await Promise.all([`800 64px ${titre}`, `700 80px ${titre}`, `500 44px ${texte}`].map((f) => document.fonts.load(f)));
  } catch {}
  x.fillStyle = p.fond;
  x.fillRect(0, 0, W, H);
  x.save();
  x.translate(W / 2 - 250, 120);
  x.scale(0.2, 0.2);
  x.fillStyle = palettes.comete;
  x.fill(new Path2D(COMETE), "evenodd");
  x.restore();
  x.fillStyle = p.texte;
  x.font = `800 64px ${titre}`;
  x.textBaseline = "middle";
  x.fillText("SUPERNOVA", W / 2 - 110, 170);
  const image = await createImageBitmap(await blobQR(r, palettes, 1240, lien));
  x.drawImage(image, 180, 300, 1240, 1240);
  x.textAlign = "center";
  const leTitre = r.titre.trim();
  let t = 80;
  do {
    x.font = `700 ${t}px ${titre}`;
    t -= 4;
  } while (x.measureText(leTitre).width > W - 200 && t > 40);
  x.fillText(leTitre, W / 2, 1680);
  x.fillStyle = p.doux;
  x.font = `500 44px ${texte}`;
  x.fillText(r.texte.trim(), W / 2, 1790);
  x.fillStyle = palettes.comete;
  x.fillRect(W / 2 - 60, 1900, 120, 8);
  return toile;
}

function nomFichier(lien, ext) {
  let h = "lien";
  try {
    const u = new URL(lien);
    h = (u.hostname.replace(/^www\./, "") + u.pathname).replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 40);
  } catch {}
  return `qr-supernova-${h}.${ext}`;
}

function telecharger(nom, blob) {
  const adresse = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = adresse;
  a.download = nom;
  a.click();
  setTimeout(() => URL.revokeObjectURL(adresse), 10000);
}

function Generateur() {
  const [r, setR] = useState(lireReglages);
  const [palettes] = useState(lirePalettes);
  const [etat, setEtat] = useState("");
  const rendu = useRef(null);
  const lien = lienFinal(r);
  const changer = (cle) => (e) =>
    setR((avant) => ({ ...avant, [cle]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  // Aperçu, redessiné un court instant après la dernière frappe.
  useEffect(() => {
    try {
      localStorage.setItem(CLE, JSON.stringify(r));
    } catch {}
    if (!lien) {
      rendu.current?.replaceChildren();
      return;
    }
    let annule = false;
    const minuterie = setTimeout(async () => {
      const zone = rendu.current;
      if (r.format === "carte") {
        const toile = await carte(r, palettes, lien);
        if (annule || !zone) return;
        toile.className = styles.carteApercu;
        zone.replaceChildren(toile);
      } else {
        const { default: QRCodeStyling } = await import("qr-code-styling");
        if (annule || !zone) return;
        zone.replaceChildren();
        new QRCodeStyling(options(r, palettes, 420, lien)).append(zone);
        zone.firstChild?.classList.add(styles.qrApercu);
      }
    }, 180);
    return () => {
      annule = true;
      clearTimeout(minuterie);
    };
  }, [r, lien, palettes]);

  async function enPng() {
    setEtat("Préparation…");
    const blob =
      r.format === "carte"
        ? await new Promise((ok) => carte(r, palettes, lien).then((toile) => toile.toBlob(ok, "image/png")))
        : await blobQR(r, palettes, 2048, lien);
    telecharger(nomFichier(lien, "png"), blob);
    setEtat(`Fichier prêt : ${nomFichier(lien, "png")}`);
  }

  async function enSvg() {
    telecharger(nomFichier(lien, "svg"), await blobQR(r, palettes, 1024, lien, "svg"));
    setEtat(`Fichier prêt : ${nomFichier(lien, "svg")}`);
  }

  async function copier() {
    try {
      await navigator.clipboard.writeText(lien);
      setEtat("Lien copié.");
    } catch {
      setEtat("Copie impossible ici : sélectionnez le lien affiché sous le champ.");
    }
  }

  const choix = (cle, titre, valeurs) => (
    <div className={styles.groupe} role="group" aria-labelledby={`titre-${cle}`}>
      <p className={styles.libelle} id={`titre-${cle}`}>
        {titre}
      </p>
      <div className={styles.choix}>
        {Object.entries(valeurs).map(([valeur, nom]) => (
          <button
            key={valeur}
            type="button"
            aria-pressed={r[cle] === valeur}
            onClick={() => setR((avant) => ({ ...avant, [cle]: valeur }))}
          >
            {cle === "style" && (
              <span
                className={styles.pastille}
                style={{ background: palettes[valeur].points, outlineColor: palettes[valeur].fond }}
                aria-hidden="true"
              />
            )}
            {nom}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className={styles.grille}>
      <section className={styles.reglages} aria-label="Réglages">
        <div className={styles.champ}>
          <label htmlFor="qr-url">Lien à encoder</label>
          <input
            id="qr-url"
            type="url"
            inputMode="url"
            autoComplete="off"
            value={r.url}
            onChange={changer("url")}
            aria-invalid={!lien}
            aria-describedby="qr-lien"
          />
          <p id="qr-lien" className={lien ? styles.lienFinal : styles.erreur} role={lien ? undefined : "alert"}>
            {lien ?? "Ce lien n'est pas valide."}
          </p>
        </div>

        <label className={styles.case}>
          <input type="checkbox" checked={r.suivi} onChange={changer("suivi")} />
          Ajouter un suivi (savoir quelle affiche amène du monde)
        </label>
        {r.suivi && (
          <div className={styles.deux}>
            {[
              ["campagne", "Événement", "kickoff-ceo"],
              ["support", "Support", "affiche, story, flyer"],
              ["source", "Endroit", "aboudaou, targa, insta"],
            ].map(([cle, nom, exemple]) => (
              <div key={cle} className={styles.champ}>
                <label htmlFor={`qr-${cle}`}>{nom}</label>
                <input id={`qr-${cle}`} type="text" value={r[cle]} placeholder={exemple} onChange={changer(cle)} />
              </div>
            ))}
          </div>
        )}

        {choix("style", "Style", STYLES)}
        {r.style === "nuit" && (
          <p className={styles.aide}>
            Attention : certains vieux téléphones lisent mal les QR codes clairs sur fond sombre. Préférez
            Classique pour les affiches.
          </p>
        )}
        {choix("forme", "Forme des points", FORMES)}
        <label className={styles.case}>
          <input type="checkbox" checked={r.logo} onChange={changer("logo")} />
          Comète Supernova au centre
        </label>

        {choix("format", "Format", FORMATS)}
        {r.format === "carte" && (
          <div className={styles.deux}>
            <div className={styles.champ}>
              <label htmlFor="qr-titre">Titre sous le QR</label>
              <input id="qr-titre" type="text" value={r.titre} maxLength={40} onChange={changer("titre")} />
            </div>
            <div className={styles.champ}>
              <label htmlFor="qr-texte">Petit texte</label>
              <input id="qr-texte" type="text" value={r.texte} maxLength={60} onChange={changer("texte")} />
            </div>
          </div>
        )}
      </section>

      <section className={styles.apercu} aria-label="Aperçu">
        <div className={styles.scene}>
          <div ref={rendu} role="img" aria-label={lien ? `QR code menant à ${lien}` : "Aucun QR code : lien invalide"} />
        </div>
        <div className={styles.actions}>
          <button type="button" className="bouton" onClick={enPng} disabled={!lien}>
            Télécharger en PNG
          </button>
          <button type="button" className="bouton bouton-secondaire" onClick={enSvg} disabled={!lien || r.format === "carte"}>
            En SVG (impression)
          </button>
          <button type="button" className="bouton bouton-secondaire" onClick={copier} disabled={!lien}>
            Copier le lien
          </button>
        </div>
        <p className={styles.etat} role="status">
          {etat}
        </p>
        <p className={styles.aide}>Testez toujours le QR code avec deux téléphones avant d&apos;imprimer.</p>
      </section>
    </div>
  );
}
