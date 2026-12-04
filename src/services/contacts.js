// Service « carnet de contacts » de l'espace équipe.
//
// Toutes les fonctions reçoivent le client Supabase de la session du
// membre connecté. C'est la base qui décide de ce qu'il voit : un contact
// privé n'apparaît qu'à son référent, et les coordonnées d'un contact
// restreint seulement au référent et aux membres qu'il a autorisés
// (règles RLS, migration carnet_contacts).

const FICHE = `
  id_contact, nom, lieu_rencontre, date_rencontre, raison_rencontre,
  visibilite, partenaire, conditions, notes, archive_le, created_at,
  referent:personne!contact_referent_fkey ( id_personne, prenom, nom ),
  ajoute_par:personne!contact_ajoute_par_fkey ( prenom, nom ),
  contact_organisation ( organisation, poste, principale, actuel )
`;

// Codes d'erreur de Postgres.
const CONTRAINTE_NON_RESPECTEE = "23514";
const ACCES_REFUSE = "42501";

// L'organisation à afficher sous le nom : la principale, sinon la première.
function organisationPrincipale(contact) {
  const liens = contact.contact_organisation ?? [];
  return liens.find((lien) => lien.principale) ?? liens[0] ?? null;
}

// Tous les contacts visibles (hors archivés), du plus récent au plus ancien.
export async function listerContacts(supabase) {
  const { data, error } = await supabase
    .from("contact")
    .select(FICHE)
    .is("archive_le", null)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);

  return data.map((contact) => ({
    ...contact,
    organisation: organisationPrincipale(contact),
  }));
}

// Une fiche, avec les coordonnées que le compte connecté a le droit de voir.
// Renvoie null si le contact n'existe pas ou n'est pas visible.
export async function lireContact(supabase, idContact) {
  const { data: contact, error } = await supabase
    .from("contact")
    .select(FICHE)
    .eq("id_contact", idContact)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!contact) return null;

  const [{ data: coordonnees, error: erreurCoordonnees }, { data: autorise, error: erreurDroit }] =
    await Promise.all([
      supabase
        .from("coordonnee_contact")
        .select("id_coordonnee, type, valeur, libelle, principal")
        .eq("id_contact", idContact)
        .order("principal", { ascending: false })
        .order("created_at", { ascending: true }),
      supabase.rpc("peut_voir_coordonnees", { p_contact: idContact }),
    ]);

  if (erreurCoordonnees) throw new Error(erreurCoordonnees.message);
  if (erreurDroit) throw new Error(erreurDroit.message);

  // Ce que le compte connecté peut modifier (la base le revérifie).
  const [{ data: moi }, { data: gererFiche }, { data: gererCoordonnees }] = await Promise.all([
    supabase.rpc("ma_personne"),
    supabase.rpc("peut_gerer_contact", { p_contact: idContact }),
    supabase.rpc("peut_gerer_coordonnees", { p_contact: idContact }),
  ]);

  const organisations = [...(contact.contact_organisation ?? [])].sort(
    (a, b) => Number(b.principale) - Number(a.principale)
  );

  return {
    ...contact,
    organisations,
    coordonnees: coordonnees ?? [],
    peutVoirCoordonnees: autorise === true,
    estReferent: Boolean(moi) && contact.referent?.id_personne === moi,
    peutModifier: gererFiche === true,
    peutModifierCoordonnees: gererCoordonnees === true,
  };
}

// Noms d'organisations déjà saisis (contacts visibles), pour les suggérer.
export async function listerOrganisations(supabase) {
  const { data, error } = await supabase
    .from("contact_organisation")
    .select("organisation")
    .order("organisation");

  if (error) throw new Error(error.message);

  const vus = new Map();
  for (const { organisation } of data) {
    const cle = organisation.toLowerCase();
    if (!vus.has(cle)) vus.set(cle, organisation);
  }
  return [...vus.values()];
}

// Enregistre une fiche complète en une seule opération (fonction
// ajouter_contact de la base : tout ou rien). Le membre connecté en
// devient le référent.
// Renvoie { id } ou { refus: "coordonnees" | "sans_coordonnee" | "droits" }.
export async function ajouterContact(supabase, valeurs) {
  const { data, error } = await supabase.rpc("ajouter_contact", {
    p_nom: valeurs.nom,
    p_lieu_rencontre: valeurs.lieu_rencontre,
    p_date_rencontre: valeurs.date_rencontre,
    p_visibilite: valeurs.visibilite,
    p_organisation: valeurs.organisation || null,
    p_poste: valeurs.poste || null,
    p_raison_rencontre: valeurs.raison_rencontre || null,
    p_conditions: valeurs.conditions || null,
    p_notes: valeurs.notes || null,
    p_partenaire: valeurs.partenaire,
    p_telephones: valeurs.telephones,
    p_emails: valeurs.emails,
  });

  // 22023 : ni téléphone ni email.
  if (error?.code === "22023") return { refus: "sans_coordonnee" };
  if (error?.code === CONTRAINTE_NON_RESPECTEE) return { refus: "coordonnees" };
  // 42501 : règle d'accès ; 23502 : compte relié à aucune fiche (pas de référent).
  if (error?.code === ACCES_REFUSE || error?.code === "23502") return { refus: "droits" };
  if (error) throw new Error(error.message);

  return { id: data };
}

// Modifie une fiche en une seule opération (fonction modifier_contact de
// la base : tout ou rien). Les coordonnées ne sont remplacées que si
// « modifierCoordonnees » est vrai.
// Renvoie {} ou { refus: "coordonnees" | "droits" }.
export async function modifierContact(supabase, idContact, valeurs, { modifierCoordonnees }) {
  const { error } = await supabase.rpc("modifier_contact", {
    p_contact: idContact,
    p_nom: valeurs.nom,
    p_lieu_rencontre: valeurs.lieu_rencontre,
    p_date_rencontre: valeurs.date_rencontre,
    p_visibilite: valeurs.visibilite,
    p_raison_rencontre: valeurs.raison_rencontre || null,
    p_conditions: valeurs.conditions || null,
    p_notes: valeurs.notes || null,
    p_partenaire: valeurs.partenaire,
    p_organisations: valeurs.organisations,
    p_modifier_coordonnees: modifierCoordonnees,
    p_telephones: valeurs.telephones,
    p_emails: valeurs.emails,
  });

  if (error?.code === CONTRAINTE_NON_RESPECTEE) return { refus: "coordonnees" };
  if (error?.code === ACCES_REFUSE) return { refus: "droits" };
  if (error) throw new Error(error.message);

  return {};
}

// Les accès d'un contact Restreint : membres autorisés + membres qu'on peut
// encore autoriser. La base ne répond qu'au référent.
export async function lireAccesContact(supabase, idContact, idReferent) {
  const [{ data: lignes, error }, { data: membres, error: erreurMembres }] = await Promise.all([
    supabase.from("acces_contact").select("id_membre").eq("id_contact", idContact),
    supabase.rpc("liste_membres"),
  ]);

  if (error) throw new Error(error.message);
  if (erreurMembres) throw new Error(erreurMembres.message);

  const idsAutorises = new Set((lignes ?? []).map((ligne) => ligne.id_membre));
  const tous = membres ?? [];

  return {
    autorises: tous.filter((membre) => idsAutorises.has(membre.id_personne)),
    candidats: tous.filter(
      (membre) => !idsAutorises.has(membre.id_personne) && membre.id_personne !== idReferent
    ),
  };
}

// Autorise un membre à voir les coordonnées.
// Renvoie {} ou { refus: "droits" | "deja" }.
export async function accorderAcces(supabase, idContact, idMembre) {
  const { error } = await supabase
    .from("acces_contact")
    .insert({ id_contact: idContact, id_membre: idMembre });

  if (error?.code === "23505") return { refus: "deja" };
  if (error?.code === ACCES_REFUSE || error?.code === CONTRAINTE_NON_RESPECTEE) {
    return { refus: "droits" };
  }
  if (error) throw new Error(error.message);
  return {};
}

// Retire l'accès d'un membre.
export async function retirerAcces(supabase, idContact, idMembre) {
  const { error } = await supabase
    .from("acces_contact")
    .delete()
    .eq("id_contact", idContact)
    .eq("id_membre", idMembre);

  if (error?.code === ACCES_REFUSE) return { refus: "droits" };
  if (error) throw new Error(error.message);
  return {};
}

// Supprime un contact. La base efface avec lui ses coordonnées, ses
// organisations et les accès accordés ; un partenaire d'événement lié
// garde sa ligne, sans le contact.
// Renvoie {} ou { refus: "droits" | "partenaire" }.
export async function supprimerContact(supabase, idContact) {
  const { data, error } = await supabase
    .from("contact")
    .delete()
    .eq("id_contact", idContact)
    .select("id_contact");

  // Partenaire d'un événement sans nom d'organisation : la ligne du
  // partenaire ne peut pas rester sans contact.
  if (error?.code === CONTRAINTE_NON_RESPECTEE) return { refus: "partenaire" };
  if (error?.code === ACCES_REFUSE) return { refus: "droits" };
  if (error) throw new Error(error.message);
  // La RLS ne lève pas d'erreur : elle ne supprime simplement rien.
  if (!data || data.length === 0) return { refus: "droits" };
  return {};
}

// Membres qu'on peut autoriser en créant un contact : tous, sauf soi-même
// (la base refuse qu'on s'accorde un accès à soi).
export async function listerMembresAutorisables(supabase) {
  const [{ data: membres, error }, { data: moi }] = await Promise.all([
    supabase.rpc("liste_membres"),
    supabase.rpc("ma_personne"),
  ]);

  if (error) throw new Error(error.message);
  return (membres ?? []).filter((membre) => membre.id_personne !== moi);
}