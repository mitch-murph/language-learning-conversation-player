// Builds the "ask another LLM to verify these dialogues" prompt from dialogue JSON files.
//   node scripts/review.mjs [--copy] <file.json> [more.json ...]
// Prints the prompt + a compact listing of every dialogue. --copy also puts it on the clipboard.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const args = process.argv.slice(2);
const copy = args.includes("--copy");
const files = args.filter((a) => !a.startsWith("--"));
if (!files.length) { console.error("usage: node scripts/review.mjs [--copy] <dialogue.json> ..."); process.exit(1); }

const dialogues = files.map((f) => JSON.parse(fs.readFileSync(f, "utf8")));
const langs = [...new Set(dialogues.map((d) => d.languageName))];
const southern = langs.some((l) => /vietnamese \(southern\)/i.test(l));

let out = `Check these language-learning dialogues (${langs.join(", ")}). Lines marked [known] come from my own verified phrasebook, so treat those as correct. For every other line, check: (1) grammar and spelling, (2) whether a native speaker would actually say it, (3) politeness and gender fit (A is a woman, B is a man), (4) the romanization, if shown, and (5) the English translation.${southern ? " Vietnamese should sound Southern (Saigon)." : ""} Some lines repeat on purpose (B asks again).

Reply per conversation with either "OK" or a list of line numbers with the problem and a corrected version. Skip anything you think is fine. Be strict. I'd rather have a false alarm than a wrong sentence.

`;
for (const d of dialogues) {
  out += `## ${d.languageName} (${d.languageCode}) - ${d.difficulty ?? "unlabelled"}${d.knownLines ? ` (${d.knownLines} from phrasebook)` : ""}\n`;
  d.lines.forEach((l, i) => { out += `${i + 1}. ${l.speaker}${l.known ? " [known]" : ""}: ${l.text}${l.romanization ? " | " + l.romanization : ""} | ${l.translation}\n`; });
  out += "\n";
}

if (copy) {
  let ok = false;
  if (process.platform === "win32") {
    // Set-Clipboard handles Unicode cleanly (clip.exe mangles it). Pass the text via a temp file.
    const tmp = path.join(os.tmpdir(), `review-${process.pid}.txt`);
    fs.writeFileSync(tmp, out, "utf8");
    const r = spawnSync("powershell", ["-NoProfile", "-Command", `Set-Clipboard -Value (Get-Content -Raw -Encoding UTF8 '${tmp}')`]);
    fs.rmSync(tmp, { force: true });
    ok = r.status === 0;
  } else {
    const cmd = process.platform === "darwin" ? ["pbcopy"] : ["xclip", "-selection", "clipboard"];
    ok = spawnSync(cmd[0], cmd.slice(1), { input: out }).status === 0;
  }
  console.error(ok ? `Copied ${out.length} characters to the clipboard.` : "Could not copy to the clipboard; use the printed text.");
}
console.log(out);
