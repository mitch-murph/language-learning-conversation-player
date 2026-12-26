# language-learning-conversation-player

A personal **listening player** for short two-person dialogues. Listen without reading, try to understand,
and only then reveal the script. Static site on GitHub Pages: no backend, no LLM calls in the app.

Dialogues are written by Claude (run on your machine), voiced per line with TTS, and committed as files.
See `docs/content-format.md` for the format and `.claude/skills/new-conversation/` for the generation workflow.

## Run locally
```bash
cd frontend && npm install && npm run dev      # http://localhost:5180
```

## Add conversations
Ask Claude Code in this repo for a new conversation (it uses the `new-conversation` skill), or by hand:
```bash
node scripts/seed.mjs scripts/dialogues/ko-wheres-the-toilet.json   # needs a fresh TTS URL in tts-url.txt (git-ignored)
node scripts/build-index.mjs                                          # validate + rebuild content/index.json
```
Commit `scripts/dialogues/` and `frontend/public/content/`, push to `main`.

## Deploy
GitHub Actions (`.github/workflows/deploy-pages.yml`) validates the content, builds with `BASE_PATH=/<repo-name>/`
and publishes to `https://<user>.github.io/<repo-name>/`. Repo Settings > Pages > Source must be **GitHub Actions**.

## Layout
```
frontend/                 React + Vite + TypeScript, hand-written CSS
frontend/public/content/  the deployed conversations (index.json, <slug>/conversation.json, <slug>/NN.mp3)
scripts/dialogues/        authoring sources (one JSON per conversation)
scripts/                  seed (TTS), build-index (validate), review (validate on another LLM), fetch-phrasebook
docs/content-format.md    file format + checklist
```
Progress and preferences live in the browser's `localStorage`.
