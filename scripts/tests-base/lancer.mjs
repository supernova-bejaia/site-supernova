// Tests de la base sans Docker : `npm run test:db`.
//
// Applique toutes les migrations de supabase/migrations/ dans un PostgreSQL
// embarqué (PGlite, en mémoire, rien n'est envoyé nulle part), puis exécute
// chaque fichier de supabase/tests/ et lit leur sortie pgTAP.
//
// La référence reste `supabase start` puis `supabase test db` (Docker) : ce
// script fait tourner les mêmes fichiers, sur une imitation de Supabase
// (supabase-simule.sql). Il ne se connecte à aucun projet Supabase.
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const dossierMigrations = join(racine, "supabase", "migrations");
const dossierTests = join(racine, "supabase", "tests");
const filtre = process.argv[2]; // facultatif : une partie du nom d'un fichier de tests

const db = new PGlite();
await db.exec(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "supabase-simule.sql"), "utf8"));

for (const fichier of readdirSync(dossierMigrations).filter((f) => f.endsWith(".sql")).sort()) {
  try {
    await db.exec(readFileSync(join(dossierMigrations, fichier), "utf8"));
  } catch (erreur) {
    console.error(`Migration ${fichier} en échec : ${erreur.message}`);
    process.exit(1);
  }
}

// `\ir fichier` (psql) : le contenu est recopié tel quel. La création de
// l'extension pgtap est remplacée par l'imitation de supabase-simule.sql.
const lire = (chemin) =>
  readFileSync(chemin, "utf8")
    .replace(/^\\ir\s+(\S+)\s*$/gm, (_, inclus) => lire(join(dirname(chemin), inclus)))
    .replace(/^create extension if not exists pgtap.*$/gim, "");

let totalOk = 0;
let totalEchecs = 0;
const fichiers = readdirSync(dossierTests)
  .filter((f) => f.endsWith(".sql") && (!filtre || f.includes(filtre)))
  .sort();

for (const fichier of fichiers) {
  let lignes = [];
  try {
    const resultats = await db.exec(lire(join(dossierTests, fichier)));
    lignes = resultats
      .flatMap((r) => r.rows.flatMap((ligne) => Object.values(ligne)))
      .filter((v) => typeof v === "string")
      .flatMap((v) => v.split("\n"));
  } catch (erreur) {
    await db.exec("rollback").catch(() => {});
    console.log(`\n✗ ${fichier} : arrêt sur une erreur SQL\n  ${erreur.message}`);
    totalEchecs++;
    continue;
  }
  const echecs = lignes.filter((l) => l.startsWith("not ok"));
  const reussis = lignes.filter((l) => l.startsWith("ok "));
  totalOk += reussis.length;
  totalEchecs += echecs.length;
  console.log(`\n${echecs.length ? "✗" : "✓"} ${fichier} : ${reussis.length} réussis, ${echecs.length} en échec`);
  for (const [i, l] of lignes.entries()) {
    if (l.startsWith("not ok")) {
      console.log(`  ${l}`);
      for (let j = i + 1; j < lignes.length && lignes[j].startsWith("#  "); j++) console.log(`  ${lignes[j]}`);
    }
  }
}

console.log(`\n${totalOk} tests réussis, ${totalEchecs} en échec.`);
process.exit(totalEchecs ? 1 : 0);
