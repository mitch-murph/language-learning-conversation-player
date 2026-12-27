---
name: new-conversation
description: Generate new listening dialogues for the conversation player. Use when the user asks for new or more conversations in a language (Korean, Vietnamese, Khmer, ...), at a difficulty (easy/medium/hard), or on a topic. Builds them from the user's own phrasebook, agrees a plan of situations, has them validated on another LLM, generates per-line TTS audio into the static content folder, and prepares them to be committed and deployed to GitHub Pages.
---

# New conversation

You (Claude) write the dialogue and call TTS. The app never calls an LLM and has **no backend**: content is static files in
`frontend/public/content/`, deployed to GitHub Pages. Full file format: `docs/content-format.md`. Work from the repo root.

## What the user wants
Learned from the first full batch (December 2026), which was thrown out:
- **Conversations built from what they are actually learning**, i.e. their own phrasebook (step 1), not generic textbook topics.
- **No repetitive conversations.** The same exchange in a different setting counts as a repeat.
- **Correct material.** Transcripts are checked on another LLM before any audio is made.
- **Situations they will really be in**, e.g. talking to a `chị` or `cô` at a market, with the pronouns that fit.

The order is fixed: **phrasebook → plan → user OKs the plan → transcripts → other LLM → fixes → audio → push when asked.**

## Your confidence is limited, so validation matters
| Language | Text | Romanization | Audio |
|---|---|---|---|
| Korean | high | medium-high | Gemini voice, good |
| Vietnamese (Southern accent) | medium: pronouns and register are easy to get wrong | n/a | accent is a prompt hint only, you can't verify it |
| Thai | medium-high | medium (tones) | Gemini voice |
| **Khmer** | **lowest** (spelling mistakes happen) | **unverified** | **no Khmer voice: goes through `en-US`, likely mispronounced** |
| Spanish | very high | n/a | good |

Always recommend validation and say plainly which language you are less sure of. You can't hear audio, so never claim it sounds right.

## 0. Pin down the request (ask only what's missing)
- **Language(s)**, **difficulty** (easy/medium/hard) and **topic**, or "a few".
- Check what already exists: read `frontend/public/content/index.json` and skim `scripts/dialogues/*.json` to see what actually happens in them: titles hide repeats. There is no limit on conversations per language and difficulty.

## 1. Load the user's phrasebook and study it
`node scripts/fetch-phrasebook.mjs ../language-learning-tts-phrasebook/frontend/.env <namespace>`

**Always pass the user's namespace** (the `#k=` word in their phrasebook link; check memory, otherwise ask). **Without it you get a shared default of about two phrases per language, which is not their phrasebook.** If a language comes back nearly empty, you have the wrong namespace. Don't write the word into committed files, and never print the `.env` secrets. The script writes `data/phrasebook.json` (git-ignored) and lists phrases with their tags.

Before planning, **read the whole list** for each language (it is long; read all of it):
- **Several lists can cover one language.** Vietnamese is under both `Vietnamese` and `Viet`; read both. Ignore `Vietnamese (Northern)` unless asked.
- **Tags** show topics and priorities (`_focus*`, `_prioritise`, `must`): favour those. Skip joke entries (e.g. tag `north`) and drills (no translation) unless asked.
- Notice **how they talk**: what they say about themselves, what they ask, which pronouns they use with whom. Stay consistent with it, and don't invent facts that contradict it (where they live, family, age, job).
- The phrasebook is mostly correct, but point out an entry that looks like a typo instead of copying it.

### Related repos (siblings of this one, read for context, don't edit)
| Repo | What to look at |
|---|---|
| `../language-learning-tts-phrasebook` | Owns the phrase API (`CLAUDE.md`, `openapi.yaml`). `frontend/src/defaultSettings.json`: the TTS prompt per language the user already hears |
| `../language-learning-desktop-phrasebook` | `src/api/tts.ts`: the same per-language accent prompts |
| `../language-learning-mobile-phrasebook` | Drive-mode listening app on the same phrases (`AGENTS.md`); source of this app's colours |

## 2. Plan, and get the plan OK'd
List one row per conversation: **situation, what the speakers are trying to do, how it opens and ends, which phrasebook phrases it practises, who is speaking to whom (pronouns)**. Show it to the user before writing any lines.
- Every conversation has its own goal and its own question-and-answer pattern. Two shopping trips, or two "asking for something" scenes, are probably the same conversation.
- No situation is reused across languages in one batch, or from what already exists.
- A given phrasebook phrase is used in **at most one conversation** per language.
- No stock filler (hello/hello, nice to meet you, where's the toilet, thank you). Vary who speaks first and how it opens and closes.

## 3. Write the transcripts
`scripts/dialogues/<lang>-<topic>.json`, e.g. `ko-at-the-cafe.json`. **The file name is the slug: the folder name and URL id.** 2-letter language prefix (`ko`, `km`, `vi`, `th`, `es`) plus a kebab-case topic. **Never put the difficulty in the name.** A slug is permanent once seeded.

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
`knownLines` is computed by the seed script; don't write it.

**All languages**
- `title` stays hidden in the app until the user reveals the script (until then it is just a number), so make it specific enough to find again (`Ordering bánh mì`, not `Food`).
- 8-12 lines. A = a woman (voice Kore), B = Mitchell, a man (voice Charon). Gender and politeness stay consistent (Korean `-요`, Thai particles).
- **Difficulty**: *easy* = mostly phrasebook phrases and words, short sentences. *medium* = about half from the phrasebook, a few connected ideas. *hard* = mostly new, longer sentences, follow-up questions. Variety comes first: never repeat a line to reach a ratio.
- `known: true` only when `text` exactly equals one of the user's phrases. Variants are `false`; mention them.
- Common, simple sentences. A wrong sentence is worse than a boring one.
- Romanization: Korean (Revised), Thai (tone-marked like the phrasebook), Khmer (match the phrasebook's style); Vietnamese/Spanish none.
- Self-check: translate each new line back to English and check grammar, naturalness, gender and register.

**Vietnamese**
- Write **standard Vietnamese** (`không`, `nhé`), no dialect spellings or slang (`tui`, `hông`, `nè`, `dữ`). The Southern accent comes **only** from the TTS `prompt` (use the Vietnamese one from the phrasebook's `defaultSettings.json`). `languageName` is `Vietnamese (Southern)`, `vi-VN`.
- **Never `mình`** (the user's choice).
- Pronouns depend on who is spoken to. With peers: `tôi` / `bạn`. With a `chị` or `cô` (market, food stall, shop): their phrases use `em` for themselves (`Cho em một bánh mì`, `Bao nhiêu tiền vậy chị?`), and she calls him `em`. With an older `cô`: `con` / `cô` (the user OK'd this). Keep each pair consistent through a conversation. The user has confirmed these.

**Khmer**: keep vocabulary minimal, prefer phrasebook wording, and say the text, romanization and audio are unverified.

## 4. Validate on another LLM
`node scripts/review.mjs --copy scripts/dialogues/<f1>.json <f2>.json ...` puts the prompt and dialogues on the clipboard. Pass the whole batch at once so it can compare them. It asks for a plain-text reply and a repetitiveness check. Recommend this every time; skipping is the user's call.

**Judge the reply, don't apply it blindly.** It has been wrong before:
- read Southern `hông` as "hip";
- swapped which speaker a line belonged to;
- pushed Vietnamese towards stiff, formal wording (`tôi`/`chúng ta` everywhere, `Được` for `Ừ`);
- listed Khmer in its heading and then reviewed none of it.

Apply real errors, say which suggestions you rejected and why, and check that every conversation got an answer. Lines you rewrite after the review are unverified again: offer one short re-check.

## 5. Generate audio
1. Needs a fresh TTS proxy URL in `tts-url.txt` (git-ignored; expires, gives 401). If the user pastes one, write it to that file without retyping or echoing the token. **Never commit it.**
2. `node scripts/seed.mjs scripts/dialogues/<file>.json`, a few files at a time. It writes `frontend/public/content/<slug>/` and rebuilds `index.json`. Resumable: only missing or changed lines are sent, so editing a line re-voices just that line.
3. TTS quirks:
   - **503** = rate limit or outage, Khmer has hit it often. Progress is saved; wait a minute and retry once. If it still fails, stop and tell the user.
   - **400 policy error** on harmless lines: the script retries, then uses a neutral prompt and prints a `WARNING` with those lines; relay it.
4. To delete a conversation: remove its folder in `frontend/public/content/` and its dialogue file, then `node scripts/build-index.mjs`.

## 6. Verify, report, push
- `node scripts/build-index.mjs` must pass. Preview: `cd frontend && npm run dev` (http://localhost:5180).
- Report what was added, which lines are unverified, TTS fallbacks, and anything still missing audio.
- **Don't commit or push unless asked.** Pushing to `main` deploys to GitHub Pages, and the workflow fails on incomplete conversations: if some have no audio, move their `content/<slug>/` folders out of the repo, run `build-index.mjs`, commit, then move them back.
