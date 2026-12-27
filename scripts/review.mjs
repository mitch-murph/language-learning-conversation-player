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

let out = `Check these language-learning dialogues (${langs.join(", ")}). I am a learner and will use these in real conversations, so they should sound natural for the relationship between the speakers, not more formal than a native speaker would be. Lines marked [known] come from my own verified phrasebook, so treat those as correct. For every other line, check: (1) grammar and spelling, (2) whether a native speaker would actually say it, (3) politeness and gender fit (A is a woman, B is a man), (4) the romanization, if shown, and (5) the English translation.${southern ? " Vietnamese is deliberately written in standard form; the Southern (Saigon) accent comes only from the text-to-speech voice. Do not suggest dialect wording or spellings (such as tui or hông), and flag any that slipped in. Pronouns depend on who is spoken to: between peers tôi and bạn; with a chị (market, stall, shop) B calls himself em and she calls him em; with an older cô B calls himself con and she calls him con. Never mình." : ""} Also check that each conversation makes sense as a whole.

Then check variety. Conversations in this set should not be repetitive: flag any two that are really the same conversation in a different setting (same goal, same question-and-answer pattern, or the same stock lines such as asking where the toilet is or saying nice to meet you), including across languages. For each one you flag, say which to change and suggest a different situation.

Reply in plain text, directly in the chat (no file, document, canvas or table), so I can copy and paste the whole reply. Answer for every conversation listed, in every language, skipping none. For each write its file name, then either "OK" or the line numbers with the problem and a corrected version (with romanization if shown, and English). Skip lines that are fine. Put the variety check at the end. Be strict. I'd rather have a false alarm than a wrong sentence.

`;
for (const [i, d] of dialogues.entries()) {
  out += `## ${path.basename(files[i], ".json")}: "${d.title}" - ${d.languageName} (${d.languageCode}) - ${d.difficulty ?? "unlabelled"}${d.knownLines ? ` (${d.knownLines} from phrasebook)` : ""}\n`;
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
