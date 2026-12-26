// Generates per-line TTS audio for a dialogue file and uploads it to the local backend.
//   node scripts/seed.mjs scripts/dialogues/<file>.json
// Needs ./tts-url.txt (git-ignored): the full TTS proxy URL including ?token=... (the token expires).
// Voices: speaker A = Kore, speaker B = Charon (Gemini TTS via the cxl proxy), one call per line.
import fs from "node:fs";

const [file] = process.argv.slice(2);
if (!file) { console.error("usage: node scripts/seed.mjs <dialogue.json>"); process.exit(1); }

const API = process.env.API_URL ?? "http://localhost:8787";
const ttsUrl = fs.readFileSync(new URL("../tts-url.txt", import.meta.url), "utf8").trim();
const d = JSON.parse(fs.readFileSync(file, "utf8"));
// Some languages (e.g. Khmer) have no Gemini voice; ttsLanguageCode lets us send en-US while storing the real code.
const ttsLang = d.ttsLanguageCode ?? d.languageCode;
const voice = { A: "Kore", B: "Charon" };
const NEUTRAL = "Speak like a calm language tutor. Read the phrase clearly.";
const prompt = d.prompt ?? "Speak like a calm language tutor. Read the phrase clearly.";

const fallbacks = [];
async function tts(text, speaker, attempt = 1, usePrompt = prompt) {
  const res = await fetch(ttsUrl, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=UTF-8" },
    body: JSON.stringify({
      input: { text, prompt: usePrompt },
      voice: { languageCode: ttsLang, name: voice[speaker], modelName: "gemini-3.1-flash-tts-preview" },
      audioConfig: { audioEncoding: "MP3", speakingRate: 1 },
    }),
  });
  if (res.status === 401) throw new Error("TTS 401: the token in tts-url.txt has expired. Paste a fresh proxy URL.");
  if (!res.ok) {
    const msg = (await res.text()).slice(0, 200);
    // The service occasionally 400s harmless short lines (false-positive policy check); retry before giving up.
    // Accent prompts occasionally trip the policy filter on short lines: after two tries, drop to a neutral prompt.
    if (res.status === 400 && attempt >= 2 && usePrompt !== NEUTRAL) { fallbacks.push(text); return tts(text, speaker, 1, NEUTRAL); }
    if ((res.status === 400 || res.status >= 500) && attempt < 6) { await new Promise((r) => setTimeout(r, 2000 * attempt)); return tts(text, speaker, attempt + 1, usePrompt); }
    throw new Error(`TTS ${res.status} for "${text}": ${msg}`);
  }
  return (await res.json()).audioContent;
}

const audio = [];
for (let i = 0; i < d.lines.length; i += 2) {
  const batch = d.lines.slice(i, i + 2);
  audio.push(...(await Promise.all(batch.map((l) => tts(l.text, l.speaker)))));
  console.log(`tts ${Math.min(i + 2, d.lines.length)} / ${d.lines.length}`);
}

if (fallbacks.length) console.log("WARNING: neutral prompt (no accent hint) used for:", fallbacks.join(" | "));
const body = {
  title: d.title, languageCode: d.languageCode, languageName: d.languageName, level: d.level, difficulty: d.difficulty, tags: d.tags ?? [],
  lines: d.lines.map((l, i) => ({ speaker: l.speaker, text: l.text, translation: l.translation, romanization: l.romanization, known: !!l.known, audioBase64: audio[i] })),
};
const res = await fetch(`${API}/conversations`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
console.log("POST", res.status, res.ok ? "saved" : await res.text());
