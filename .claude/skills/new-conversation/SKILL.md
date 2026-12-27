---
name: new-conversation
description: Generate new listening dialogues for the conversation player. Use when the user asks for new or more conversations in a language (Korean, Vietnamese, Khmer, ...), at a difficulty (easy/medium/hard), or on a topic. Builds them from the user's verified phrasebook, recommends validating them on another LLM, generates per-line TTS audio into the static content folder, and prepares them to be committed and deployed to GitHub Pages.
---

# New conversation

You (Claude) write the dialogue and call TTS. The app never calls an LLM and has **no backend**: content is static files in
`frontend/public/content/`, deployed to GitHub Pages. Full file format: `docs/content-format.md`. Work from the repo root.

## Your confidence is limited, so validation matters
You are not equally reliable in every language the user studies. Be upfront about this, the user has said they don't want
incorrect material to learn from:

| Language | Text | Romanization | Audio |
|---|---|---|---|
| Korean | high | medium-high | Gemini voice, good |
| Vietnamese (Southern accent) | medium-high | n/a | accent is a prompt hint only, can't be verified by you |
| Thai | medium-high | medium (tones) | Gemini voice |
| **Khmer** | **lowest** | **unverified** | **no Khmer voice: goes through `en-US`, likely mispronounced** |
| Spanish | very high | n/a | good |

**Always recommend validating new dialogues on another LLM (step 3) before generating audio**, and say so plainly: "I'm
less confident in <language>; I'd like another model to check these." Audio costs TTS calls and is hard to redo, so
validate first. It's the user's choice to skip, never skip it silently. You can't hear audio, so never claim it sounds right.

## 0. Pin down the request (ask only what's missing)
- **Language(s)**: Vietnamese is *Southern* in audio only: standard written text, Southern accent from TTS (`languageName: "Vietnamese (Southern)"`, `vi-VN`).
- **Difficulty** (easy/medium/hard, can be several per topic) and **topic**, or "a few".
- Check what already exists so you don't duplicate: `node scripts/build-index.mjs` then read `frontend/public/content/index.json`
  (titles, languages, difficulties), and skim `scripts/dialogues/*.json` to see what actually happens in them: titles hide repeats. **There is no limit of one conversation per language and difficulty**: users add many.

## 1. Load the user's phrasebook (the "known" material)
`node scripts/fetch-phrasebook.mjs` reads `../language-learning-tts-phrasebook/frontend/.env` (never print its secrets), writes
`data/phrasebook.json` and lists phrases per language. Ignore entries with no translation (drills). Pass a different `.env` path
as arg 1 and a namespace as arg 2 if needed. The phrasebook is small and verified correct. Build on it, don't contradict it.

## 2. Plan for variety, then draft the dialogue files
The user has complained that conversations were the same thing under a different theme (e.g. asking where the toilet is, again and again). Before writing any lines, list one row per conversation: **situation, what the speakers are trying to do, how it opens, how it ends**. Compare the rows with each other (across all languages in the batch) and with what already exists, and replace any that overlap.
- Every conversation has its own goal and its own core question-and-answer pattern. A new setting around the same exchange is a repeat.
- No situation is reused across languages in one batch either.
- A phrasebook phrase appears **at most once per language** across the whole library, and only where it fits naturally. Never add it as filler to raise the known count; zero known lines is fine.
- Don't pad with stock exchanges (hello/hello, nice to meet you, where's the toilet, thank you). Vary who speaks first, how it opens and how it closes; don't repeat "how much is it?" or "I'll take it" across a batch.

Write `scripts/dialogues/<lang>-<topic>.json`, e.g. `ko-at-the-cafe.json`. **The file name is the conversation's slug and
becomes its folder and URL id.** Use a 2-letter language prefix (`ko`, `km`, `vi`, `th`, `es`) plus a kebab-case topic.
**Never put the difficulty in the name** (it's a field, and one topic may exist at several difficulties: add a suffix like
`ko-at-the-cafe-2` only if the same title already exists). A slug is permanent once seeded: renaming means a new folder.

```json
{
  "title": "Introductions",            // no difficulty word in the title, the app shows a chip
  "difficulty": "easy | medium | hard",
  "languageCode": "ko-KR", "languageName": "Korean",
  "ttsLanguageCode": "en-US",          // only for languages Gemini has no voice for (Khmer)
  "prompt": "Speak in a natural ...",  // optional TTS pacing/accent prompt
  "tags": ["greetings"],
  "lines": [ { "speaker": "A", "text": "...", "translation": "...", "romanization": "...", "known": true } ]
}
```
`knownLines` is computed by the seed script from the `known` flags; don't write it.

**Rules**
- **Length 8-12 lines.** Two speakers: A = a woman (voice Kore), B = a man named Mitchell (voice Charon). Keep gender and politeness consistent (polite register: Korean `-요`, Thai particles, Vietnamese `bạn` between peers, `anh`/`chị` with strangers and in shops).
- **Difficulty is about the language, not the known-line count**: *easy* = very short sentences, everyday words. *medium* = longer exchanges, a few connected ideas. *hard* = more vocabulary, longer sentences, follow-up questions. Use phrasebook phrases where they fit (see the variety rules above); never repeat lines to reach a ratio.
- **`known: true` only when `text` exactly equals a phrasebook phrase** in that language. Variants (gender swaps etc.) are `false`; mention them to the user.
- Use common, simple sentences. Never invent exotic vocabulary; a wrong sentence is worse than a boring one.
- Romanization: Korean (Revised), Thai (tone-marked like the phrasebook), Khmer; Vietnamese/Spanish none. It is the least reliable part, flag it.
- **Self-check before showing anything**: translate every new line back to English and check grammar, naturalness, gender and register. Fix what you find. This does not replace step 3.
- **Khmer**: keep vocabulary minimal, say the audio and romanization are unverified, and don't generate new Khmer beyond what the user explicitly asks for.
- Vietnamese: **write standard Vietnamese** (`không`, `tôi`/`mình`, `nhé`), no dialect spellings or slang (`tui`, `hông`, `nè`, `dữ`). The Southern accent comes only from the TTS `prompt` (see the TTS notes). The review prompt says this too.

## 3. Validate on another LLM (recommended)
Ask once, and say why (your lower confidence in the language): "Want to validate these with another LLM before I generate audio? I'd recommend it for <language>."
- Yes: `node scripts/review.mjs --copy scripts/dialogues/<f1>.json <f2>.json ...` puts the verifier prompt plus all dialogues on the clipboard (also prints them). The prompt asks for a plain-text reply and also asks the reviewer to flag repetitive conversations. Pass all dialogues of a batch in one call so it can compare them. The user pastes the reply back.
- Replace any conversation the reviewer (or you) finds repetitive, and have the replacement checked too.
- Apply each correction to the JSON files (edit `text`, `romanization`, `translation`; keep `known` accurate). If you disagree with a correction, say so rather than silently ignoring it (e.g. check that a romanization matches the script).
- No: continue, but say in your final report which lines are new and unverified.

## 4. Generate audio into the content folder
1. Needs a fresh TTS proxy URL (token expires) in `tts-url.txt` at the repo root (git-ignored). If a call returns 401, ask the user to paste a new URL and write it to that file. **Never echo the token, never commit it.**
2. Seed **one or a few files at a time**: `node scripts/seed.mjs scripts/dialogues/<file>.json`. It writes
   `frontend/public/content/<slug>/{conversation.json, 00.mp3, ...}` and rebuilds `index.json`.
3. Seeding is **resumable and idempotent**: only missing or changed lines are sent to TTS (tracked by `audioHash`), so rerunning after a failure or after editing one line is cheap. `--force` regenerates everything.
4. TTS quirks:
   - **503** = rate limit or outage. Progress is saved; wait 30-60 s and rerun. If everything 503s, stop and tell the user rather than hammering.
   - **400 policy error** on harmless short lines happens, especially with accent prompts. The script retries, then falls back to a neutral prompt and prints a `WARNING` listing those lines; relay it. Rewording a line also works.
5. To delete a conversation: remove its folder in `frontend/public/content/` and run `node scripts/build-index.mjs`.

## 5. Verify and report
- `node scripts/build-index.mjs` must pass (it checks audio files, line counts, `knownLines`, and rewrites `index.json`).
- Preview: `cd frontend && npm run dev`, open http://localhost:5180.
- Tell the user: what was added (language, difficulty, known/total), which lines are new and unverified, any TTS fallbacks, and the caveats above (Khmer, romanization, can't hear audio).
- **Don't commit or push unless asked.** When they do: commit `scripts/dialogues/*.json` and `frontend/public/content/` together. Pushing to `main` deploys to GitHub Pages (`.github/workflows/deploy-pages.yml`), and the workflow fails if `index.json` is out of date.
