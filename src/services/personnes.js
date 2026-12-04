// Annuaire « Personnes » : tout le monde (Noyau et Orbite), pour les Head
// of et la direction. La base ne livre ces fiches qu'à partir du niveau
// Head of ; les emails et téléphones n'en font jamais partie (direction
// seulement, à la demande : coordonnees_personne()).

function verifier({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

const COLONNES_ADHESION = `id_adhesion, id_personne, type, statut, date_debut, date_fin,
  consentement_newsletter, attentes,
  saison ( id_saison, nom ),
  departement ( id_departement, nom ),
  personne ( id_personne, prenom, nom, etablissement, filiere, annee, fondateur ),
  interet_adhesion ( centre_interet ( nom ) )`;

const COLONNES_OCCUPATION = `id_personne, debut, fonction ( libelle, niveau ), departement ( nom )`;

// Regroupe les adhésions par personne et en tire une ligne d'annuaire.
function versPersonnes(adhesions, occupations) {
  const parPersonne = new Map();
  for (const adhesion of adhesions) {
    if (!adhesion.personne) continue;
    const liste = parPersonne.get(adhesion.id_personne) ?? [];
    liste.push(adhesion);
    parPersonne.set(adhesion.id_personne, liste);
  }

  return [...parPersonne.values()].map((liste) => {
    // La plus récente d'abord ; l'adhésion en cours si elle existe, sinon
    // celle qui attend un renouvellement.
    liste.sort((a, b) => b.date_debut.localeCompare(a.date_debut));
    const actuelle =
      liste.find((a) => a.statut === "ACTIVE") ?? liste.find((a) => a.statut === "SUSPENDUE") ?? liste[0];
    const { personne } = actuelle;

    const fonctions = occupations
      .filter((o) => o.id_personne === personne.id_personne)
      .map((o) => ({
        libelle: o.fonction?.libelle ?? "",
        niveau: o.fonction?.niveau ?? 0,
        departement: o.departement?.nom ?? null,
        debut: o.debut,
      }))
      .sort((a, b) => b.niveau - a.niveau);

    const centres = [
      ...new Set(liste.flatMap((a) => a.interet_adhesion.map((lien) => lien.centre_interet?.nom).filter(Boolean))),
    ].sort((a, b) => a.localeCompare(b, "fr"));

    return {
      id: personne.id_personne,
      prenom: personne.prenom,
      nom: personne.nom,
      fondateur: personne.fondateur,
      etablissement: personne.etablissement ?? null,
      filiere: personne.filiere ?? null,
      annee: personne.annee ?? null,
      cercle: actuelle.type, // ORBITE ou NOYAU
      actif: actuelle.statut === "ACTIVE",
      // Orbite : reconduite une fois, en attente de renouvellement.
      enAttente: actuelle.statut === "SUSPENDUE",
      departement: actuelle.departement?.nom ?? null,
      idDepartement: actuelle.departement?.id_departement ?? null,
      newsletter: actuelle.consentement_newsletter,
      saisons: [...new Set(liste.map((a) => a.saison?.nom).filter(Boolean))],
      // Date de la toute première adhésion : « membre depuis ».
      depuis: liste[liste.length - 1].date_debut,
      fonctions,
      niveauFonction: fonctions[0]?.niveau ?? 0,
      centres,
    };
  });
}

// Toutes les personnes qui ont (ou ont eu) une adhésion.
export async function listerPersonnes(supabase) {
  const [adhesions, occupations] = await Promise.all([
    supabase.from("adhesion").select(COLONNES_ADHESION).then(verifier),
    supabase.from("occupation").select(COLONNES_OCCUPATION).is("fin", null).then(verifier),
  ]);
  return versPersonnes(adhesions ?? [], occupations ?? []);
}

// Une personne, avec le détail de ses adhésions, ou null.
export async function lirePersonne(supabase, idPersonne) {
  const [adhesions, occupations] = await Promise.all([
    supabase.from("adhesion").select(COLONNES_ADHESION).eq("id_personne", idPersonne).then(verifier),
    supabase
      .from("occupation")
      .select(COLONNES_OCCUPATION)
      .eq("id_personne", idPersonne)
      .is("fin", null)
      .then(verifier),
  ]);
  if (!adhesions?.length) return null;

  const [personne] = versPersonnes(adhesions, occupations ?? []);
  return {
    ...personne,
    adhesions: adhesions
      .map((a) => ({
        id: a.id_adhesion,
        cercle: a.type,
        statut: a.statut,
        saison: a.saison?.nom ?? "",
        debut: a.date_debut,
        fin: a.date_fin,
        attentes: a.attentes,
      }))
      .sort((a, b) => b.debut.localeCompare(a.debut)),
  };
}
