---
name: new-conversation
description: Generate new listening dialogues for the conversation player. Use when the user asks for new or more conversations in a language (Korean, Vietnamese, Khmer, ...), at a difficulty (easy/medium/hard), or on a topic. Builds them from the user's verified phrasebook, can export them for another LLM to validate, then generates per-line TTS audio and seeds the local app.
---

# New conversation

You (Claude) write the dialogue, call TTS and upload. The app never calls an LLM. Work from the repo root.

## 0. Pin down the request (ask only what's missing)
- **Language(s)**: Vietnamese is the *Southern* variety (`languageName: "Vietnamese (Southern)"`, `vi-VN`).
- **Difficulty tier(s)** and **topic**, or "a few of each".
- Check what already exists so you don't duplicate: `curl -s localhost:8787/conversations`. If the API is down, start it (below).

## 1. Load the user's phrasebook (the "known" material)
`node scripts/fetch-phrasebook.mjs` reads `../language-learning-tts-phrasebook/frontend/.env` (never print its secrets), writes `data/phrasebook.json` and lists phrases per language. Ignore entries with no translation (drills). Pass a different `.env` path as arg 1 and a namespace as arg 2 if needed.

The phrasebook is small and verified correct. Build on it, don't contradict it.

## 2. Draft the dialogue files
Write `scripts/dialogues/<language>-<difficulty>[-<topic>].json`:

```json
{
  "title": "Introductions",            // no difficulty word in the title, the app shows a chip
  "difficulty": "easy | medium | hard",
  "languageCode": "ko-KR", "languageName": "Korean",
  "ttsLanguageCode": "en-US",          // only for languages Gemini has no voice for (Khmer)
  "prompt": "Speak in a natural ...",  // optional TTS pacing/accent prompt
  "tags": ["greetings"],
  "knownLines": "3/12",                // informational
  "lines": [ { "speaker": "A", "text": "...", "translation": "...", "romanization": "...", "known": true } ]
}
```

**Rules**
- **Length 8-12 lines.** Two speakers: A = a woman (voice Kore), B = a man named Mitchell (voice Charon). Keep gender and politeness consistent (polite register: Korean `-요`, Thai particles, Vietnamese `bạn`).
- **Tiers by how much comes from the phrasebook**: *easy* = about half or more of the lines are known phrases (repeating them is fine, e.g. "asks again"), the rest only tiny words (hello, excuse me, thanks). *medium* = about a quarter to a third known. *hard* = almost all new, one or two known phrases. As the phrasebook grows, make easy tighter (all known) and hard newer.
- **`known: true` only when `text` exactly equals a phrasebook phrase** in that language. Variants (gender swaps etc.) are `false`; mention them to the user.
- Use common, simple sentences. Never invent exotic vocabulary; a wrong sentence is worse than a boring one.
- Romanization: Korean (Revised), Thai (tone-marked like the phrasebook), Khmer; Vietnamese/Spanish none. It is the least reliable part, flag it.
- **Self-check before showing anything**: translate every new line back to English and check grammar, naturalness, gender and register. Fix what you find.
- **Khmer is the weakest language.** No Khmer voice exists (audio goes through `en-US`), so keep vocabulary minimal and tell the user the audio and romanization are unverified. Don't generate new Khmer beyond what the user explicitly asks for.
- Vietnamese: Southern forms (`tui`, `hông`, `nè`, `dữ`). Add the accent `prompt`, but see the TTS notes.

## 3. Offer validation on another LLM (optional, don't block)
Ask once: "Want to validate these with another LLM before I generate audio?"
- Yes: `node scripts/review.mjs --copy scripts/dialogues/<f1>.json <f2>.json ...` puts the verifier prompt plus all dialogues on the clipboard (also prints them). The user pastes the reply back.
- Apply each correction to the JSON files (edit `text`, `romanization`, `translation`; keep `known` accurate). If you disagree with a correction, say so rather than silently ignoring it (e.g. check that a romanization matches the script).
- No: continue, but mention which lines are new and unverified.

## 4. Generate audio and seed the app
1. Needs a fresh TTS proxy URL (token expires) in `tts-url.txt` at the repo root (git-ignored). If a call returns 401, ask the user to paste a new URL and write it to that file. **Never echo the token, never commit it.**
2. Make sure the servers are up (below), then seed **one file at a time**:
   `node scripts/seed.mjs scripts/dialogues/<file>.json` (one TTS call per line, two in parallel, retries, then POSTs to the API).
3. TTS quirks:
   - **503** = rate limit or outage. Pause (30-60 s) before retrying; if everything 503s, stop and tell the user rather than hammering.
   - **400 policy error** on harmless short lines happens, especially with accent prompts. The script retries, then falls back to a neutral prompt and prints a `WARNING` listing those lines; relay it. Rewording a line also works.
   - Can't hear the audio, so never claim it sounds right.
4. Seeding twice creates duplicates. To redo one: `curl -X DELETE localhost:8787/conversations/<id>`, then reseed.

## 5. Verify and report
- `curl -s localhost:8787/conversations` shows the new entries with `difficulty` and `knownLines`.
- Tell the user: what was added (language, tier, known/total), which lines are new and unverified, any TTS fallbacks, and the caveats above (Khmer, romanization). Don't commit unless asked.

## Running the app locally
- API: `cd backend && npm run dev` (port 8787). **Restart it after backend code changes if it was started without watch.**
- UI: `cd frontend && npm run dev` (port 5180, strict). Open http://localhost:5180.
- Background start on Windows: `Start-Process -WindowStyle Hidden cmd "/c cd /d <repo>\backend && npx tsx src/server.ts"` (and `npx vite` in `frontend`).
