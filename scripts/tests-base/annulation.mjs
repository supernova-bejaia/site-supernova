// Vérifie qu'un fichier de supabase/annulations/ remet la base exactement
// dans l'état d'avant sa migration : `node scripts/tests-base/annulation.mjs`.
// Même base embarquée que lancer.mjs (PGlite, rien n'est envoyé nulle part).
import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ici = dirname(fileURLToPath(import.meta.url));
const supabase = join(ici, "..", "..", "supabase");
const lire = (...chemin) => readFileSync(join(...chemin), "utf8");

// Tout ce qu'une migration peut changer : fonctions (code et droits),
// règles RLS, déclencheurs, schémas, tables.
const etat = async (db) =>
  (await db.query(`
    select 'fonction ' || p.oid::regprocedure || ' ' || coalesce(p.proacl::text, '') || ' ' || pg_get_functiondef(p.oid)
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'prive') and p.prokind = 'f'
    union all select 'regle ' || tablename || ' ' || policyname || ' ' || cmd || ' ' || coalesce(qual, '') || ' ' || coalesce(with_check, '')
    from pg_policies where schemaname = 'public'
    union all select 'declencheur ' || tgrelid::regclass || ' ' || tgname from pg_trigger where not tgisinternal
    union all select 'schema ' || nspname from pg_namespace
    union all select 'table ' || oid::regclass || ' ' || coalesce(relacl::text, '') from pg_class where relkind = 'r'
    order by 1`)).rows.map((l) => Object.values(l)[0].replaceAll("\r", "")); // fins de ligne Windows : sans effet sur le code

let echecs = 0;
const migrations = readdirSync(join(supabase, "migrations")).filter((f) => f.endsWith(".sql")).sort();

for (const annulation of readdirSync(join(supabase, "annulations")).filter((f) => f.endsWith("_annuler.sql"))) {
  const migration = annulation.replace("_annuler.sql", ".sql");
  const db = new PGlite();
  await db.exec(lire(ici, "supabase-simule.sql"));
  // Historique des migrations, tenu par Supabase en ligne.
  await db.exec("create schema supabase_migrations; create table supabase_migrations.schema_migrations (version text primary key)");
  for (const f of migrations.filter((f) => f < migration)) await db.exec(lire(supabase, "migrations", f));

  const avant = await etat(db);
  await db.exec(lire(supabase, "migrations", migration));
  const pendant = await etat(db);
  await db.exec(lire(supabase, "annulations", annulation));
  const apres = await etat(db);

  const manquant = avant.filter((l) => !apres.includes(l));
  const enTrop = apres.filter((l) => !avant.includes(l));
  const ok = manquant.length === 0 && enTrop.length === 0 && pendant.join() !== avant.join();
  if (!ok) echecs++;
  console.log(`${ok ? "✓" : "✗"} ${annulation} : ${ok ? "état d'avant retrouvé" : "différences"}`);
  for (const l of manquant) console.log(`  manquant : ${process.env.TOUT ? l : l.slice(0, 160)}`);
  for (const l of enTrop) console.log(`  en trop  : ${process.env.TOUT ? l : l.slice(0, 160)}`);
}
process.exit(echecs ? 1 : 0);
