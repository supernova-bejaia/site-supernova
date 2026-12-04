// Équipe : les membres du Noyau, leurs fonctions et leurs départements.
//
// Lecture pour tout membre (fonction equipe_noyau() et table occupation).
// Les actions (nommer, retirer, affecter, coordonnées) passent par des
// fonctions de la base qui vérifient elles-mêmes les droits : direction
// seulement, et jamais sur soi-même.

function verifier({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

// Le motif de fin n'est pas lisible ici : il passe par motifs_fin()
// (direction et personne concernée seulement).
const COLONNES_OCCUPATION = `id_occupation, id_personne, code_fonction, id_departement, debut, fin,
  fonction ( libelle, niveau, fin_par_passation ),
  departement ( nom )`;

// Une occupation telle que l'affichent les pages.
function versFonction(occupation) {
  return {
    id: occupation.id_occupation,
    code: occupation.code_fonction,
    libelle: occupation.fonction?.libelle ?? occupation.code_fonction,
    niveau: occupation.fonction?.niveau ?? 0,
    // Vrai : ne se retire pas, se termine à la nomination du successeur.
    parPassation: Boolean(occupation.fonction?.fin_par_passation),
    idDepartement: occupation.id_departement ?? null,
    departement: occupation.departement?.nom ?? null,
    debut: occupation.debut,
    fin: occupation.fin,
  };
}

const parNiveau = (a, b) => b.niveau - a.niveau || a.debut.localeCompare(b.debut);

// Tous les membres actuels du Noyau, avec leurs fonctions en cours,
// triés : direction, Head of, puis membres, chacun par prénom.
export async function listerEquipe(supabase) {
  const [membres, occupations] = await Promise.all([
    supabase.rpc("equipe_noyau").then(verifier),
    supabase.from("occupation").select(COLONNES_OCCUPATION).is("fin", null).then(verifier),
  ]);

  return (membres ?? [])
    .map((membre) => {
      const fonctions = (occupations ?? [])
        .filter((occupation) => occupation.id_personne === membre.id_personne)
        .map(versFonction)
        .sort(parNiveau);
      return { ...membre, fonctions, niveau: fonctions[0]?.niveau ?? 1 };
    })
    .sort((a, b) => b.niveau - a.niveau || a.prenom.localeCompare(b.prenom, "fr"));
}

// Un membre actuel du Noyau, avec toutes ses fonctions (en cours et
// passées), ou null s'il n'est pas (ou plus) membre.
export async function lireMembre(supabase, idPersonne) {
  const [membres, occupations, motifs] = await Promise.all([
    supabase.rpc("equipe_noyau").then(verifier),
    supabase
      .from("occupation")
      .select(COLONNES_OCCUPATION)
      .eq("id_personne", idPersonne)
      .order("debut", { ascending: false })
      .then(verifier),
    // Vide si le compte n'a pas le droit de lire les motifs.
    supabase.rpc("motifs_fin", { p_personne: idPersonne }).then(verifier),
  ]);

  const membre = (membres ?? []).find((m) => m.id_personne === idPersonne);
  if (!membre) return null;

  const motifParOccupation = new Map((motifs ?? []).map((m) => [m.id_occupation, m.motif_fin]));
  const toutes = (occupations ?? []).map(versFonction);
  return {
    ...membre,
    fonctions: toutes.filter((fonction) => !fonction.fin).sort(parNiveau),
    historique: toutes
      .filter((fonction) => fonction.fin)
      .map((fonction) => ({ ...fonction, motifFin: motifParOccupation.get(fonction.id) ?? null })),
  };
}

// Départements actifs, pour les listes de choix.
export async function listerDepartements(supabase) {
  return verifier(
    await supabase.from("departement").select("id_departement, nom").eq("actif", true).order("nom")
  );
}

// Fonctions qu'on peut attribuer (table fonction), de la plus haute à la
// plus basse : code, libellé, niveau, rattachée ou non à un département.
export async function listerFonctions(supabase) {
  return verifier(
    await supabase
      .from("fonction")
      .select("code, libelle, niveau, par_departement")
      .order("niveau", { ascending: false })
  );
}

// Titulaires actuels de chaque fonction : une seule personne par fonction
// (et par département pour Head of). Clé « CODE:id_departement » → nom.
export async function listerTitulaires(supabase) {
  const data = verifier(
    await supabase
      .from("occupation")
      // Deux liens vers personne (titulaire, auteur de la nomination) :
      // on précise lequel.
      .select("code_fonction, id_departement, personne:personne!occupation_id_personne_fkey ( prenom, nom )")
      .is("fin", null)
  );
  return Object.fromEntries(
    (data ?? []).map((ligne) => [
      `${ligne.code_fonction}:${ligne.id_departement ?? ""}`,
      ligne.personne ? `${ligne.personne.prenom} ${ligne.personne.nom}` : "un membre",
    ])
  );
}

// ---------- Actions de la direction ----------
// Chacune renvoie { ok: true } ou { refus: message } (message de la base
// quand elle refuse pour une raison prévue : droits, soi-même…).

const REFUS_PREVUS = new Set(["42501", "22023", "23514"]);

function resultat({ data, error }) {
  if (!error) return { ok: true, data };
  if (REFUS_PREVUS.has(error.code)) return { refus: error.message };
  throw new Error(error.message);
}

export async function lireCoordonnees(supabase, idPersonne) {
  const r = resultat(await supabase.rpc("coordonnees_personne", { p_personne: idPersonne }));
  return r.ok ? { ok: true, coordonnees: r.data?.[0] ?? { email: null, tel: null } } : r;
}

// Fiche d'une personne à corriger (direction seulement) : prénom, nom,
// email, téléphone, études. Renvoie { ok, fiche } ou { refus }.
export async function lireFicheAModifier(supabase, idPersonne) {
  const r = resultat(await supabase.rpc("fiche_a_modifier", { p_personne: idPersonne }));
  if (!r.ok) return r;
  return r.data?.[0] ? { ok: true, fiche: r.data[0] } : { refus: "Fiche introuvable." };
}

// Corrige la fiche d'une personne (direction seulement ; ni le formulaire
// public ni la personne elle-même ne changent l'email et le téléphone).
export async function modifierFiche(supabase, idPersonne, fiche) {
  return resultat(
    await supabase.rpc("modifier_fiche_personne", {
      p_personne: idPersonne,
      p_prenom: fiche.prenom,
      p_nom: fiche.nom,
      p_email: fiche.email,
      p_tel: fiche.tel,
      p_etablissement: fiche.etablissement,
      p_filiere: fiche.filiere,
      p_annee: fiche.annee,
    })
  );
}

// Attribue une fonction (Head of d'un département, Chief Supervisor,
// Président). Le titulaire actuel, s'il y en a un, termine la sienne :
// passation. La base vérifie les règles : direction pour Head of, compte
// propriétaire pour Président et Chief Supervisor, jamais sur soi-même.
export async function nommer(supabase, idPersonne, codeFonction, idDepartement) {
  return resultat(
    await supabase.rpc("nommer", {
      p_personne: idPersonne,
      p_fonction: codeFonction,
      p_departement: idDepartement,
    })
  );
}

export async function terminerFonction(supabase, idOccupation, motif) {
  return resultat(await supabase.rpc("terminer_fonction", { p_occupation: idOccupation, p_motif: motif }));
}

export async function affecterDepartement(supabase, idAdhesion, idDepartement) {
  return resultat(
    await supabase.rpc("affecter_departement", { p_adhesion: idAdhesion, p_departement: idDepartement })
  );
}
