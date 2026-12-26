// Validates all conversations in frontend/public/content and regenerates content/index.json.
//   node scripts/build-index.mjs           validate + write index.json (exit 1 on errors)
//   node scripts/build-index.mjs --check   validate only; also fails if index.json is out of date (used by CI)
import fs from "node:fs";
import { buildIndex, writeIndex, INDEX_FILE } from "./lib/content.mjs";

const check = process.argv.includes("--check");
const { index, errors, warnings } = buildIndex();
for (const w of warnings) console.warn("warning:", w);
for (const e of errors) console.error("error:  ", e);
if (errors.length) { console.error(`\n${errors.length} problem(s). Fix them (or finish seeding) and rerun.`); process.exit(1); }

const next = JSON.stringify(index, null, 2) + "\n";
if (check) {
  const cur = fs.existsSync(INDEX_FILE) ? fs.readFileSync(INDEX_FILE, "utf8") : "";
  if (cur !== next) { console.error("error: content/index.json is out of date. Run: node scripts/build-index.mjs"); process.exit(1); }
  console.log(`ok: ${index.length} conversations`);
} else {
  writeIndex(index);
  console.log(`wrote index.json: ${index.length} conversations`);
}
