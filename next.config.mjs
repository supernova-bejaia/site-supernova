// Images des articles et des photos d'événements : elles sont hébergées
// dans le stockage Supabase du projet. On n'autorise que ces deux
// dossiers-là, sur ce serveur-là (lu dans la variable d'environnement,
// jamais écrit en dur).
const adresseSupabase = process.env.NEXT_PUBLIC_SUPABASE_URL;
const imagesAutorisees = adresseSupabase
  ? ["articles", "evenements"].map((dossier) => ({
      protocol: "https",
      hostname: new URL(adresseSupabase).hostname,
      pathname: `/storage/v1/object/public/${dossier}/**`,
    }))
  : [];

// Politique de sécurité du contenu : ce que les pages ont le droit de
// charger. Tout vient du site lui-même, sauf les images du stockage
// Supabase. Les scripts en ligne restent permis (Next.js en écrit dans
// chaque page) ; les scripts venus d'un autre site, les plugins, la
// balise <base> et l'envoi de formulaires vers un autre site sont bloqués.
// En développement, Next.js a besoin d'eval et d'une connexion websocket.
const developpement = process.env.NODE_ENV !== "production";
const origineSupabase = adresseSupabase ? new URL(adresseSupabase).origin : "";
const politiqueContenu = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${developpement ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${origineSupabase}`.trim(),
  "font-src 'self'",
  `connect-src 'self'${developpement ? " ws: wss:" : ""}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  // Le site ne peut pas être affiché dans un cadre sur un autre site
  // (protection contre le « détournement de clic »).
  "frame-ancestors 'none'",
].join("; ");

// En-têtes de sécurité envoyés avec toutes les pages.
const entetesSecurite = [
  // Même protection que frame-ancestors, pour les anciens navigateurs.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: politiqueContenu },
  // Le navigateur respecte le type annoncé d'un fichier, sans le deviner.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Vers un autre site, seule l'adresse du site est transmise, pas la page.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Le site n'utilise ni caméra, ni micro, ni géolocalisation.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // N'annonce pas la technologie utilisée (« X-Powered-By: Next.js »).
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: entetesSecurite },
      // Service worker de l'application Espace équipe : toujours revérifié, pour
      // qu'une nouvelle version soit prise en compte tout de suite.
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
      // Images de la charte (public/marque) : gardées un jour par le
      // navigateur, au lieu d'être revérifiées à chaque page (un aller-retour
      // de plus par image sur un réseau mobile lent). Une image modifiée
      // prend un nouveau nom, comme le veut la règle du projet.
      {
        source: "/marque/:fichier*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ];
  },
  images: {
    remotePatterns: imagesAutorisees,
  },
  experimental: {
    serverActions: {
      // Une image de couverture pèse jusqu'à 2 Mo : la limite d'envoi par
      // défaut (1 Mo) est relevée, avec une marge pour le texte de l'article.
      bodySizeLimit: "3mb",
    },
  },
};

export default nextConfig;
