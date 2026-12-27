// Generates per-line TTS audio for dialogue files into the static content store, then rebuilds index.json.
//   node scripts/seed.mjs scripts/dialogues/<file>.json [more files...] [--force]
// Output: frontend/public/content/<slug>/{conversation.json, 00.mp3, 01.mp3, ...}; slug = the dialogue file name.
// Resumable and idempotent: a line is only sent to TTS if its mp3 is missing or its text/voice/prompt changed
// (tracked by audioHash). --force regenerates everything.
// Needs ./tts-url.txt (git-ignored): the full TTS proxy URL including ?token=... (the token expires).
// Voices: speaker A = Kore, B = Charon (Gemini TTS via the cxl proxy), one call per line.
import fs from "node:fs";
import path from "node:path";
import {
  CONTENT, MODEL, VOICE, NEUTRAL_PROMPT, DEFAULT_PROMPT, ROOT, audioFile, buildIndex, lineHash, listSlugs, readJson, slugOf, writeIndex, writeJson,
} from "./lib/content.mjs";

const args = process.argv.slice(2);
const force = args.includes("--force");
const files = args.filter((a) => !a.startsWith("--"));
if (!files.length) { console.error("usage: node scripts/seed.mjs <dialogue.json> [...] [--force]"); process.exit(1); }

const ttsUrl = fs.readFileSync(path.join(ROOT, "tts-url.txt"), "utf8").trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let fallbacks = [];
async function tts(d, text, speaker, attempt = 1, usePrompt = d.prompt ?? DEFAULT_PROMPT) {
  // Some languages (e.g. Khmer) have no Gemini voice; ttsLanguageCode lets us send en-US while storing the real code.
  const res = await fetch(ttsUrl, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=UTF-8" },
    body: JSON.stringify({
      input: { text, prompt: usePrompt },
      voice: { languageCode: d.ttsLanguageCode ?? d.languageCode, name: VOICE[speaker], modelName: MODEL },
      audioConfig: { audioEncoding: "MP3", speakingRate: 1 },
    }),
  });
  if (res.status === 401) throw new Error("TTS 401: the token in tts-url.txt has expired. Paste a fresh proxy URL.");
  if (!res.ok) {
    const msg = (await res.text()).slice(0, 200);
    // The service occasionally 400s harmless short lines (false-positive policy check). Accent prompts trip it more:
    // after two tries drop to a neutral prompt (and warn). 5xx = rate limit/outage: back off.
    if (res.status === 400 && attempt >= 2 && usePrompt !== NEUTRAL_PROMPT) { fallbacks.push(text); return tts(d, text, speaker, 1, NEUTRAL_PROMPT); }
    if ((res.status === 400 || res.status >= 500) && attempt < 6) { await sleep(2000 * attempt); return tts(d, text, speaker, attempt + 1, usePrompt); }
    throw new Error(`TTS ${res.status} for "${text}": ${msg}`);
  }
  return Buffer.from((await res.json()).audioContent, "base64");
}

let failed = false;
for (const file of files) {
  const d = readJson(file);
  const slug = slugOf(file);
  const dir = path.join(CONTENT, slug);
  const convFile = path.join(dir, "conversation.json");
  fs.mkdirSync(dir, { recursive: true });
  const prev = fs.existsSync(convFile) ? readJson(convFile) : null;
  fallbacks = [];

  const lines = d.lines.map((l, n) => {
    const hash = lineHash(d, l);
    const old = prev?.lines?.[n];
    const have = fs.existsSync(audioFile(slug, n)) && old?.audioHash === hash;
    return { n, speaker: l.speaker, text: l.text, translation: l.translation, romanization: l.romanization || undefined, known: l.known || undefined, audioHash: have && !force ? hash : undefined, _hash: hash };
  });
  const todo = lines.filter((l) => !l.audioHash);
  console.log(`${slug}: ${lines.length - todo.length} cached, ${todo.length} to generate`);

  // Numbered per language, and kept for good once given.
  const number = prev?.number ?? 1 + Math.max(0, ...listSlugs()
    .map((s) => readJson(path.join(CONTENT, s, "conversation.json")))
    .filter((c) => c.languageName === d.languageName).map((c) => c.number ?? 0));

  const save = () => {
    const known = lines.filter((l) => l.known).length;
    writeJson(convFile, {
      id: slug, number, title: d.title, languageCode: d.languageCode, languageName: d.languageName, level: d.level,
      difficulty: d.difficulty, knownLines: known, tags: d.tags ?? [], createdAt: prev?.createdAt ?? new Date().toISOString(),
      lines: lines.map(({ _hash, ...l }) => l),
    });
  };

  try {
    for (let i = 0; i < todo.length; i += 2) {
      await Promise.all(todo.slice(i, i + 2).map(async (l) => {
        fs.writeFileSync(audioFile(slug, l.n), await tts(d, l.text, l.speaker));
        l.audioHash = l._hash;
      }));
      save(); // checkpoint so a crash or 503 mid-way can resume
      console.log(`  tts ${Math.min(i + 2, todo.length)} / ${todo.length}`);
    }
    // Remove audio of lines that no longer exist (conversation got shorter).
    for (const f of fs.readdirSync(dir)) if (f.endsWith(".mp3") && Number(f.slice(0, -4)) >= lines.length) fs.rmSync(path.join(dir, f));
  } catch (e) {
    console.error(`  ${slug} incomplete: ${e.message}\n  Progress is saved; rerun the same command to resume.`);
    failed = true;
  } finally {
    save();
  }
  if (fallbacks.length) console.log("  WARNING: neutral prompt (no accent hint) used for:", fallbacks.join(" | "));
}

const { index, errors } = buildIndex();
if (!errors.length) { writeIndex(index); console.log(`index.json: ${index.length} conversations`); }
else console.log(`index.json not updated (${errors.length} problem(s), e.g. incomplete conversations):\n  ${errors.slice(0, 5).join("\n  ")}`);
process.exit(failed ? 1 : 0);
