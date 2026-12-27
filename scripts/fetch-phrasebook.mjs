// Dumps the user's verified phrasebook (language-learning-tts-phrasebook) to data/phrasebook.json
// and prints it grouped by language. The phrases are the "known" material for new dialogues.
//   node scripts/fetch-phrasebook.mjs [path/to/phrasebook/frontend/.env] [namespace]
// Reads VITE_LAMBDA_URL + VITE_HMAC_SECRET from that .env. Secrets are never printed.
import fs from "node:fs";
import { createHmac } from "node:crypto";

const envPath = process.argv[2] ?? new URL("../../language-learning-tts-phrasebook/frontend/.env", import.meta.url);
const env = fs.readFileSync(envPath, "utf8");
const get = (k) => env.match(new RegExp(`^${k}=(.*)$`, "m"))?.[1].trim() ?? (() => { throw new Error(`${k} missing in ${envPath}`); })();

const token = createHmac("sha256", get("VITE_HMAC_SECRET")).update(String(Math.floor(Date.now() / 30000))).digest("hex");
const headers = { "x-app-token": token };
if (process.argv[3]) headers["x-namespace"] = process.argv[3];

const res = await fetch(get("VITE_LAMBDA_URL").replace(/\/$/, "") + "/phrases", { headers });
if (!res.ok) throw new Error(`phrasebook API ${res.status}`);
const j = await res.json();
const phrases = (Array.isArray(j) ? j : j.phrases ?? []).map((p) => ({
  languageName: p.languageName, languageCode: p.languageCode, text: p.text,
  romanization: p.transcription || "", translation: p.translation || "", tags: p.tags ?? [],
}));

fs.mkdirSync(new URL("../data/", import.meta.url), { recursive: true });
fs.writeFileSync(new URL("../data/phrasebook.json", import.meta.url), JSON.stringify(phrases, null, 2));

const by = {};
for (const p of phrases) (by[p.languageName] ??= []).push(p);
for (const [lang, list] of Object.entries(by)) {
  console.log(`\n## ${lang} (${list[0].languageCode}) - ${list.length} phrases`);
  for (const p of list) if (p.translation) console.log(`- ${p.text} | ${p.romanization} | ${p.translation}${p.tags.length ? ` [${p.tags.join(", ")}]` : ""}`);
  const noTr = list.filter((p) => !p.translation).length;
  if (noTr) console.log(`(${noTr} more with no translation, e.g. practice drills, ignore for dialogues)`);
}
