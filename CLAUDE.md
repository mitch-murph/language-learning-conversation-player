# language-learning-conversation-player

Listening player for generated two-speaker dialogues. See README.md for running it.

## Design decisions
- **The app never generates content and never calls an LLM, and there is no backend.** Claude, run locally by the user,
  writes dialogues and calls TTS (one call per line, fixed voice per speaker: A = Kore, B = Charon, Gemini TTS via the
  cxl proxy) into static files under `frontend/public/content/`, committed to git and deployed to GitHub Pages
  (format: `docs/content-format.md`). The app is a player + reveal UI (no quiz, no status/progress badges — both removed on request).
- **Titles are hidden until the script is revealed**, so the first listen is a guess: the app shows a per-language
  number (`number`, assigned by `seed.mjs`) instead. Don't surface titles, tags or slugs anywhere before reveal.
- **Per-line audio**, so the app controls timing (gap between lines, replay, slow, loop, jump).
- **"Hidden until reveal" is UI-level only.** The API returns the full script; the player simply doesn't
  render text until the user peeks/reveals.
- **Static content**: `frontend/public/content/index.json` + `<slug>/conversation.json` + `NN.mp3`. Slugs are `<lang>-<topic>`, never include difficulty (many conversations per language/difficulty are expected).
- **Installable PWA, works offline** (used on iPhone from the Home Screen). On opening online (and via the Download button)
  `src/offline.ts` saves all content with the Cache API; `public/sw.js` keeps the app and serves saved files, including Safari's range
  requests. Audio URLs carry `?v=<audioHash>`. The github.io origin is shared with other apps, so cache names start
  `cp-`. No service worker in dev; test offline with `npm run build && npm run preview`. Icons: `scripts/make-icon.mjs`.
- **Visuals**: layout from the "Player" Claude Design canvas; colours copied from
  `../language-learning-mobile-phrasebook/src/theme.js` (blue accent, white / `#0f1115`). Fonts: IBM Plex
  (Sans, Sans KR, Thai Looped, Mono) + Noto Sans Khmer. Don't reintroduce the comic/ink themes.
- Dev UI port 5180 (strict — 5173 is used by other projects). Deployed to GitHub Pages by `.github/workflows/deploy-pages.yml` at `/<repo-name>/` (`BASE_PATH`).

## What the user wants from conversations
- Built from **their own phrasebook**. Fetch it with their namespace (the `#k=` word): the default is a tiny shared list, not theirs.
- **Not repetitive**: the same exchange in a different setting is a repeat. Agree the situations before writing lines.
- **Checked on another LLM before audio**, with plain-text replies. Judge the reviewer's suggestions; it makes mistakes.
- Vietnamese is **standard written form**, Southern accent from TTS only, never `mình`; pronouns follow who is spoken to (e.g. `chị`/`cô` at a market).
- Related repos for context: `../language-learning-{tts,desktop,mobile}-phrasebook`.

## Generating conversations
Use the `new-conversation` skill (`.claude/skills/new-conversation/`). Helpers: `scripts/fetch-phrasebook.mjs`
(known phrases), `scripts/review.mjs` (prompt for validating on another LLM), `scripts/seed.mjs` (TTS into the content folder), `scripts/build-index.mjs` (validate + index). **Claude is less reliable in Khmer/Vietnamese/Thai: always recommend validating new dialogues on another LLM before generating audio.**
Conversations carry a `difficulty` (easy/medium/hard) and per-line `known` flags (lines taken from the phrasebook).

## Gotchas
- The TTS proxy token expires (401). Refresh it into `tts-url.txt` (git-ignored) before seeding.
- Khmer has no Gemini voice; the phrasebook app falls back to sending `en-US` as the language code.
