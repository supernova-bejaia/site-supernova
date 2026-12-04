// Vérification rapide : `node src/lib/icone-ressource.verif.mjs`
import assert from "node:assert/strict";
import { iconeRessource } from "./icone-ressource.js";

assert.equal(iconeRessource("https://www.instagram.com/supernova.bejaia"), "instagram");
assert.equal(iconeRessource("https://drive.google.com/drive/folders/1AbC"), "drive");
assert.equal(iconeRessource("https://drive.google.com/drive/u/0/folders/1AbC"), "drive");
assert.equal(iconeRessource("https://drive.google.com/file/d/1AbC/view"), "document");
assert.equal(iconeRessource("https://docs.google.com/document/d/1AbC/edit"), "document");
assert.equal(iconeRessource("https://supernova-bejaia.vercel.app/"), "site");
assert.equal(iconeRessource("https://exemple.org"), "lien");
assert.equal(iconeRessource("pas une adresse"), "lien");
assert.equal(iconeRessource("https://drive.google.com/drive/folders/abc", "Charte graphique"), "document");
assert.equal(iconeRessource("https://site-supernova-peach.vercel.app"), "site");
console.log("icone-ressource : ok");
