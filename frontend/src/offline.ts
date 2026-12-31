import { conversationUrl, indexUrl, linesWithAudio } from "./api";
import type { ConversationSummary } from "./types";

// Download saves every conversation with the Cache API; public/sw.js serves it.
const CONTENT = "cp-content-v1"; // same name as in public/sw.js
const CONCURRENCY = 8; // the files are tiny, so time goes on round trips

/** Needs a secure context (https or localhost). */
export const canDownload = typeof caches !== "undefined" && "serviceWorker" in navigator;

const absolute = (url: string) => new URL(url, window.location.href).href;

export interface Saved {
  lines: number;
  bytes: number;
}

export async function savedAudio(): Promise<Saved> {
  const cache = await caches.open(CONTENT);
  let lines = 0;
  let bytes = 0;
  for (const request of await cache.keys()) {
    if (!new URL(request.url).pathname.endsWith(".mp3")) continue;
    const res = await cache.match(request);
    if (!res) continue;
    lines += 1;
    bytes += (await res.blob()).size;
  }
  return { lines, bytes };
}

/** Runs `job` over `items`, a few at a time. Returns how many failed. */
async function pool<T>(items: T[], job: (item: T) => Promise<void>): Promise<number> {
  const queue = [...items];
  let failed = 0;
  const worker = async () => {
    for (let item = queue.pop(); item !== undefined; item = queue.pop()) {
      try {
        await job(item);
      } catch {
        failed += 1; // stays missing; tapping Download again retries it
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return failed;
}

type OnProgress = (done: number, total: number) => void;

let running: Promise<number> | null = null;
let report: OnProgress = () => {};

export const isDownloading = () => running !== null;

/**
 * Saves whatever is new or changed and prunes what's gone. Throws if offline.
 * A call made while one is running joins it and takes over its progress.
 */
export function downloadAll(onProgress: OnProgress): Promise<number> {
  report = onProgress;
  running ??= download().finally(() => (running = null));
  return running;
}

async function download(): Promise<number> {
  // Ask the browser not to evict our data. It may decline.
  await navigator.storage?.persist?.().catch(() => {});
  const cache = await caches.open(CONTENT);

  const fetchOk = async (url: string) => {
    const res = await fetch(url, { cache: "no-cache" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res;
  };

  const indexRes = await fetchOk(indexUrl());
  const list = (await indexRes.clone().json()) as ConversationSummary[];
  await cache.put(indexUrl(), indexRes);

  const wanted = new Set([absolute(indexUrl())]);
  const audio: string[] = [];
  let failed = await pool(list, async ({ id }) => {
    const url = conversationUrl(id);
    wanted.add(absolute(url));
    const res = await fetchOk(url);
    const conv = await res.clone().json();
    await cache.put(url, res);
    for (const line of linesWithAudio(id, conv.lines)) audio.push(absolute(line.audioUrl));
  });

  const stored = new Set((await cache.keys()).map((r) => r.url));
  const missing = audio.filter((url) => !stored.has(url));
  let done = 0;
  failed += await pool(missing, async (url) => {
    try {
      await cache.put(url, await fetchOk(url));
    } finally {
      report(++done, missing.length);
    }
  });

  // Only prune after a clean run: a failed script would look like removed audio.
  if (!failed) {
    for (const url of audio) wanted.add(url);
    for (const url of stored) if (!wanted.has(url)) await cache.delete(url);
  }
  return failed;
}
