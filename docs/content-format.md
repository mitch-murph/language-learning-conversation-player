# Content format

The app is a static site. Everything it plays lives in `frontend/public/content/` and is deployed to GitHub Pages as-is.
There is no backend and no database. Claude generates content locally; git is the storage.

```
scripts/dialogues/<slug>.json            authoring source (what Claude writes, what gets reviewed)
frontend/public/content/
  index.json                             generated list of all conversations (never edit by hand)
  <slug>/conversation.json               generated from the dialogue + audio hashes
  <slug>/00.mp3, 01.mp3, ...             one TTS clip per line (n, zero-padded, 0-based)
```

## Slug
The dialogue file name without `.json`, e.g. `ko-wheres-the-toilet`. It is the folder name, the `id` in the JSON and
the id the app uses. Format: 2-letter language prefix + kebab-case topic. **No difficulty in the slug**: difficulty is
a field, and many conversations per language and difficulty are expected. Slugs are permanent: renaming means a new
folder (delete the old one).

## Dialogue file (`scripts/dialogues/<slug>.json`)
| Field | Notes |
|---|---|
| `title` | Shown only after the script is revealed, so make it easy to find again. No difficulty word. |
| `difficulty` | `easy` / `medium` / `hard` (share of phrasebook material and how demanding the language is, see the skill). |
| `languageCode`, `languageName` | e.g. `ko-KR` / `Korean`; Vietnamese is `vi-VN` / `Vietnamese (Southern)`. |
| `ttsLanguageCode` | Optional. Language code sent to TTS when Gemini has no voice (Khmer: `en-US`). |
| `prompt` | Optional TTS style prompt (e.g. an accent hint). Part of the audio hash. |
| `tags` | Optional string array. |
| `lines[]` | 8-12 lines: `speaker` (`A` woman / Kore, `B` man / Charon), `text`, `translation`, optional `romanization`, `known` (true only if `text` is exactly a phrasebook phrase). |

## Generated files
`conversation.json` = the dialogue plus `id`, `number` (per language, kept once given; the app shows it instead of
the title until the script is revealed), `createdAt`, `knownLines`, and per line `n` and `audioHash`
(hash of text + voice + TTS language + prompt + model). `seed.mjs` only calls TTS for lines whose mp3 is missing
or whose hash changed, so editing one line regenerates one clip.
`index.json` = summary of every conversation (id, title, language, difficulty, knownLines, tags, lineCount, createdAt).

## Commands
| Command | Does |
|---|---|
| `node scripts/fetch-phrasebook.mjs` | Download the user's known phrases to `data/phrasebook.json` (git-ignored). |
| `node scripts/review.mjs --copy <dialogues...>` | Copy the "validate on another LLM" prompt + dialogues to the clipboard. |
| `node scripts/seed.mjs <dialogues...> [--force]` | TTS into the content folder (resumable), then rebuild `index.json`. Needs `tts-url.txt`. |
| `node scripts/build-index.mjs [--check]` | Validate content and rewrite `index.json`. `--check` (used by CI) fails if anything is missing or stale. |

## Add a conversation (checklist)
1. Draft `scripts/dialogues/<slug>.json` (use the `new-conversation` skill).
2. Validate on another LLM, apply corrections (recommended, especially Khmer / Vietnamese / Thai).
3. `node scripts/seed.mjs scripts/dialogues/<slug>.json`.
4. Preview: `cd frontend && npm run dev` (http://localhost:5180).
5. Commit `scripts/dialogues/` and `frontend/public/content/`, push to `main`: the Pages workflow deploys it.

## Deploy
`.github/workflows/deploy-pages.yml` runs on push to `main`: `build-index.mjs --check`, then `vite build` with
`BASE_PATH=/<repo-name>/`, then publishes to GitHub Pages. One-time setup: repo Settings > Pages > Source: **GitHub Actions**.
Site URL: `https://<user>.github.io/<repo-name>/`. Limits: 1 GB published size, so about 0.4 MB per conversation leaves lots of room.
Progress and preferences stay in the browser's `localStorage`.
