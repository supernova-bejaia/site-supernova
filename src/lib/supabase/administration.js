import "server-only";
import { createClient } from "@supabase/supabase-js";
import { NIVEAUX } from "@/lib/droits";

// Client Supabase d'ADMINISTRATION : il utilise la clé secrète
// (service_role), qui ignore toutes les règles de la base.
//
// Il ne sert qu'à une chose : gérer les comptes de connexion (créer un
// compte, envoyer l'invitation, bloquer ou débloquer), ce que la clé
// publique ne permet pas. Toute lecture ou écriture de données passe par le
// client de la session (lib/supabase/session.js), soumis à la RLS.
//
//   - « server-only » : importer ce fichier dans un composant du navigateur
//     fait échouer la construction du site ;
//   - la clé est lue ici et nulle part ailleurs ;
//   - il faut donner le niveau du compte connecté, lu dans la base
//     (obtenirAccesAdmin) : en dessous de la direction, rien n'est créé.

// Faux tant que la clé n'est pas renseignée : le reste du site fonctionne,
// seules les invitations sont indisponibles.
export const administrationDisponible = () => Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);

export function creerClientAdministration(niveau) {
  if (!(niveau >= NIVEAUX.DIRECTION)) {
    throw new Error("Client d'administration refusé : réservé à la direction.");
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !cle) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY manquante : voir .env.example.");
  }

  return createClient(url, cle, { auth: { persistSession: false, autoRefreshToken: false } });
}
