# language-learning-conversation-player

Listening player for generated two-speaker dialogues. See README.md for running it.

## Design decisions
- **The app never generates content and never calls an LLM.** Claude, run locally by the user, writes
  dialogues, calls TTS (one call per line, fixed voice per speaker: A = Kore, B = Charon, Gemini TTS via the
  cxl proxy) and POSTs to `/conversations`. The app is a player + reveal UI (no quiz, no status/progress badges — both removed on request).
- **Per-line audio**, so the app controls timing (gap between lines, replay, slow, loop, jump).
- **"Hidden until reveal" is UI-level only.** The API returns the full script; the player simply doesn't
  render text until the user peeks/reveals.
- **Backend** mirrors language-learning-tts-phrasebook: `routes/` parse + validate, `usecases/` hold
  logic against `IConversationRepository` / `IAudioStore` interfaces. Today they're file-backed
  (`backend/data/`); swap in DynamoDB/S3 implementations for deploy without touching use cases.
- **Visuals**: layout from the "Player" Claude Design canvas; colours copied from
  `../language-learning-mobile-phrasebook/src/theme.js` (blue accent, white / `#0f1115`). Fonts: IBM Plex
  (Sans, Sans KR, Thai Looped, Mono) + Noto Sans Khmer. Don't reintroduce the comic/ink themes.
- Ports: API 8787, UI 5180 (strict — 5173 is used by other projects).

## Generating conversations
Use the `new-conversation` skill (`.claude/skills/new-conversation/`). Helpers: `scripts/fetch-phrasebook.mjs`
(known phrases), `scripts/review.mjs` (prompt for validating on another LLM), `scripts/seed.mjs` (TTS + upload).
Conversations carry a `difficulty` (easy/medium/hard) and per-line `known` flags (lines taken from the phrasebook).

## Gotchas
- The TTS proxy token expires (401). Refresh it into `tts-url.txt` (git-ignored) before seeding.
- Khmer has no Gemini voice; the phrasebook app falls back to sending `en-US` as the language code.
