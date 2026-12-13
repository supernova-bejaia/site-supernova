// Invitations et accès à l'espace équipe (rubrique Équipe, direction).
//
// Deux clients :
//   supabase        la session du compte connecté : la base vérifie son
//                   niveau et fait tout ce qui touche aux données
//                   (migration inviter_membres) ;
//   administration  la clé secrète (lib/supabase/administration.js) :
//                   seulement les comptes de connexion et les emails.

import { URL_SITE } from "@/lib/site";

const PAGE_INVITATION = `${URL_SITE}/admin/invitation`;
const PAGE_MOT_DE_PASSE = `${URL_SITE}/admin/reset-password`;

// Refus prévus par la base : leur message est écrit pour être affiché.
const REFUS_PREVUS = new Set(["42501", "22023"]);

function verifier({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

// Pourquoi un email ne peut pas être invité (fonction etat_compte).
const REFUS_EMAIL = {
  PROPRIETAIRE: "Cet email est celui du compte propriétaire.",
  ACTIF: "Cette personne a déjà un compte et un accès à l'espace équipe : rien à faire.",
  EN_ATTENTE:
    "Cette personne a déjà été invitée. Pour lui renvoyer l'email, utilisez « Renvoyer l'invitation » sur la page Équipe.",
  RETIRE:
    "L'accès de cette personne a été retiré. Pour le lui rendre, ouvrez sa fiche dans Équipe, puis « Rendre l'accès ».",
  COMPTE_SANS_ACCES:
    "Cet email a déjà un compte de connexion, sans accès à l'espace équipe. Utilisez une autre adresse, ou supprimez ce compte dans Supabase (Authentication > Users) avant de l'inviter.",
};

const REFUS_CHAMP = {
  nom: "Vérifiez le nom.",
  prenom: "Vérifiez le prénom.",
  email: "Cette adresse email ne semble pas valide.",
  tel: "Ce numéro ne semble pas valide.",
  etablissement: "Choisissez l'établissement.",
  filiere: "Indiquez la filière.",
  annee: "Choisissez l'année d'études.",
  departement: "Choisissez un département actif.",
};

function refusDeLaBase(error) {
  const champ = error.message.match(/^CHAMP_INVALIDE:(\w+)/)?.[1];
  if (champ) return { refus: "Certains champs sont à corriger.", erreurs: { [champ]: REFUS_CHAMP[champ] } };
  if (error.message.includes("AUCUNE_SAISON_ACTIVE")) {
    return { refus: "Aucune saison n'est active : un membre ne peut pas être ajouté pour le moment." };
  }
  if (error.message.includes("COMPTE_INDISPONIBLE")) return { refus: REFUS_EMAIL.ACTIF };
  if (REFUS_PREVUS.has(error.code)) return { refus: error.message };
  return null;
}

// Invite un membre. Renvoie { ok, emailEnvoye } ou { refus, erreurs? }.
//
//   1. l'email est-il libre ?
//   2. création du compte de connexion, sans envoyer d'email ;
//   3. la base fait le reste en une seule opération : personne, adhésion
//      Noyau, département, accès. Si elle refuse, le compte est supprimé ;
//   4. l'email part en dernier : personne ne reçoit d'invitation vers un
//      espace où il n'a pas accès. S'il échoue, le membre est bien ajouté,
//      et « Renvoyer l'invitation » suffit.
export async function inviterMembre({ supabase, administration }, membre) {
  const etat = verifier(await supabase.rpc("etat_compte", { p_email: membre.email }));
  if (etat === "COMPTE_SANS_ACCES") {
    // Reste d'un essai interrompu : un compte jamais utilisé se refait.
    const ancien = verifier(await supabase.rpc("compte_jamais_utilise", { p_email: membre.email }));
    if (!ancien) return { refus: REFUS_EMAIL.COMPTE_SANS_ACCES };
    verifier(await administration.auth.admin.deleteUser(ancien));
  } else if (etat !== "LIBRE") {
    return { refus: REFUS_EMAIL[etat] ?? REFUS_EMAIL.ACTIF };
  }

  const creation = await administration.auth.admin.createUser({ email: membre.email });
  if (creation.error?.code === "email_exists") return { refus: REFUS_EMAIL.ACTIF };
  const { user: compte } = verifier(creation);

  const { error } = await supabase.rpc("inviter_membre", {
    p_email: membre.email,
    p_prenom: membre.prenom,
    p_nom: membre.nom,
    p_tel: membre.tel,
    p_etablissement: membre.etablissement,
    p_filiere: membre.filiere,
    p_annee: membre.annee,
    p_departement: membre.idDepartement,
  });
  if (error) {
    await administration.auth.admin.deleteUser(compte.id);
    const refus = refusDeLaBase(error);
    if (refus) return refus;
    throw new Error(error.message);
  }

  const envoi = await envoyerInvitation(administration, membre.email);
  return { ok: true, emailEnvoye: Boolean(envoi.ok) };
}

// Envoie l'email d'invitation. Si le lien a déjà été ouvert sans choisir de
// mot de passe, Supabase refuse une seconde invitation : on envoie alors
// l'email « mot de passe oublié », qui mène au même résultat.
async function envoyerInvitation(administration, email) {
  let { error } = await administration.auth.admin.inviteUserByEmail(email, { redirectTo: PAGE_INVITATION });
  if (error?.code === "email_exists") {
    ({ error } = await administration.auth.resetPasswordForEmail(email, { redirectTo: PAGE_MOT_DE_PASSE }));
  }
  if (!error) return { ok: true };

  console.error("Envoi d'une invitation en échec :", error.code ?? "", error.message);
  return {
    refus:
      error.status === 429
        ? "Trop d'emails envoyés en peu de temps. Réessayez dans une heure."
        : "L'email n'a pas pu partir. Réessayez dans un instant.",
  };
}

// Membres invités qui ne sont pas encore entrés, les plus récents d'abord.
export async function listerInvitations(supabase) {
  return verifier(await supabase.rpc("invitations_en_attente")) ?? [];
}

export async function renvoyerInvitation({ supabase, administration }, idPersonne) {
  const invitation = (await listerInvitations(supabase)).find((i) => i.id_personne === idPersonne);
  if (!invitation) return { refus: "Cette invitation n'est plus en attente. Rechargez la page." };
  return envoyerInvitation(administration, invitation.email);
}

// L'invité vient de choisir son mot de passe. Une panne ici ne doit pas
// l'empêcher d'entrer : il resterait seulement « en attente » dans la liste.
export async function accepterInvitation(supabase) {
  const { error } = await supabase.rpc("accepter_invitation");
  if (error) console.error("Acceptation d'une invitation en échec :", error.message);
}

// Accès d'une personne : PROPRIETAIRE, ACTIF, EN_ATTENTE, RETIRE ou AUCUN.
export async function lireAcces(supabase, idPersonne) {
  return verifier(await supabase.rpc("acces_personne", { p_personne: idPersonne }));
}

const DUREE_BLOCAGE = "876000h"; // cent ans : Supabase demande une durée

// Retire l'accès : la base coupe les droits aussitôt, puis le compte de
// connexion est bloqué. Si ce blocage échoue, la personne ne voit déjà plus
// rien : le site refuse tout compte sans accès.
export async function retirerAcces({ supabase, administration }, idPersonne) {
  const { data: idCompte, error } = await supabase.rpc("retirer_acces", { p_personne: idPersonne });
  if (error) {
    if (REFUS_PREVUS.has(error.code)) return { refus: error.message };
    throw new Error(error.message);
  }
  const blocage = await administration.auth.admin.updateUserById(idCompte, { ban_duration: DUREE_BLOCAGE });
  if (blocage.error) console.error("Blocage d'un compte en échec :", blocage.error.message);
  return { ok: true };
}

// Rend l'accès, puis débloque le compte. Si le déblocage échoue, l'accès est
// retiré de nouveau : la fiche n'annonce jamais un accès qui ne marche pas.
export async function rendreAcces({ supabase, administration }, idPersonne) {
  const { data: idCompte, error } = await supabase.rpc("rendre_acces", { p_personne: idPersonne });
  if (error) {
    if (REFUS_PREVUS.has(error.code)) return { refus: error.message };
    throw new Error(error.message);
  }
  const deblocage = await administration.auth.admin.updateUserById(idCompte, { ban_duration: "none" });
  if (deblocage.error) {
    await supabase.rpc("retirer_acces", { p_personne: idPersonne });
    throw new Error(deblocage.error.message);
  }
  return { ok: true };
}
