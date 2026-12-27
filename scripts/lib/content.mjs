// Shared helpers for the static content store: frontend/public/content/<slug>/{conversation.json, 00.mp3, 01.mp3, ...}
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const CONTENT = path.join(ROOT, "frontend/public/content");
export const INDEX_FILE = path.join(CONTENT, "index.json");

export const VOICE = { A: "Kore", B: "Charon" };
export const MODEL = "gemini-3.1-flash-tts-preview";
export const NEUTRAL_PROMPT = "Speak like a calm language tutor. Read the phrase clearly.";
export const DEFAULT_PROMPT = NEUTRAL_PROMPT;
export const DIFFICULTIES = ["easy", "medium", "hard"];

export const pad = (n) => String(n).padStart(2, "0");
export const slugOf = (file) => path.basename(file, ".json");
export const readJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
export const writeJson = (f, v) => fs.writeFileSync(f, JSON.stringify(v, null, 2) + "\n", "utf8");
export const audioFile = (slug, n) => path.join(CONTENT, slug, `${pad(n)}.mp3`);

/** What the audio of one line depends on. If this changes, the mp3 must be regenerated. */
export function lineHash(d, line) {
  const ttsLang = d.ttsLanguageCode ?? d.languageCode;
  const prompt = d.prompt ?? DEFAULT_PROMPT;
  return crypto.createHash("sha1").update(JSON.stringify([line.text, VOICE[line.speaker], ttsLang, prompt, MODEL])).digest("hex").slice(0, 12);
}

export function listSlugs() {
  if (!fs.existsSync(CONTENT)) return [];
  return fs.readdirSync(CONTENT, { withFileTypes: true })
    .filter((e) => e.isDirectory() && fs.existsSync(path.join(CONTENT, e.name, "conversation.json")))
    .map((e) => e.name).sort();
}

/** Validates every conversation and builds the index. Returns { index, errors, warnings }. */
export function buildIndex() {
  const index = [], errors = [], warnings = [], numbers = new Set();
  for (const slug of listSlugs()) {
    const c = readJson(path.join(CONTENT, slug, "conversation.json"));
    const err = (m) => errors.push(`${slug}: ${m}`);
    const warn = (m) => warnings.push(`${slug}: ${m}`);
    if (c.id !== slug) err(`id "${c.id}" must equal the folder name`);
    for (const k of ["title", "languageCode", "languageName", "createdAt"]) if (!c[k]) err(`missing "${k}"`);
    const key = `${c.languageName} ${c.number}`;
    if (!Number.isInteger(c.number)) err('missing "number" (rerun seed.mjs)');
    else if (numbers.has(key)) err(`number ${c.number} is already used in ${c.languageName}`);
    numbers.add(key);
    if (!DIFFICULTIES.includes(c.difficulty)) err(`difficulty must be one of ${DIFFICULTIES.join("/")}`);
    if (!Array.isArray(c.lines) || c.lines.length === 0) { err("no lines"); continue; }
    if (c.lines.length < 8 || c.lines.length > 12) warn(`${c.lines.length} lines (convention is 8-12)`);
    c.lines.forEach((l, i) => {
      if (l.n !== i) err(`line ${i}: n must be ${i}`);
      if (!["A", "B"].includes(l.speaker)) err(`line ${i}: speaker must be A or B`);
      if (!l.text || !l.translation) err(`line ${i}: text and translation are required`);
      if (!l.audioHash) err(`line ${i}: no audio generated yet (run seed.mjs)`);
      const f = audioFile(slug, i);
      if (!fs.existsSync(f) || fs.statSync(f).size < 500) err(`line ${i}: missing or empty ${path.basename(f)}`);
    });
    const known = c.lines.filter((l) => l.known).length;
    if (c.knownLines !== known) err(`knownLines is ${c.knownLines} but ${known} lines are marked known`);
    const extra = fs.readdirSync(path.join(CONTENT, slug)).filter((f) => f.endsWith(".mp3") && Number(f.slice(0, -4)) >= c.lines.length);
    if (extra.length) warn(`orphan audio: ${extra.join(", ")}`);
    index.push({
      id: c.id, number: c.number, title: c.title, languageCode: c.languageCode, languageName: c.languageName, level: c.level,
      difficulty: c.difficulty, knownLines: c.knownLines, tags: c.tags ?? [], lineCount: c.lines.length, createdAt: c.createdAt,
    });
  }
  return { index, errors, warnings };
}

export function writeIndex(index) {
  fs.mkdirSync(CONTENT, { recursive: true });
  writeJson(INDEX_FILE, index);
}
