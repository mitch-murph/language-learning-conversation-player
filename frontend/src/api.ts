import type { Conversation, ConversationSummary, LineDto } from "./types";

// Static content: frontend/public/content/index.json + content/<slug>/conversation.json + NN.mp3 (see docs/content-format.md).
// BASE_URL is "/" in dev and "/<repo-name>/" on GitHub Pages.
const CONTENT = `${import.meta.env.BASE_URL}content`;

export const indexUrl = () => `${CONTENT}/index.json`;
export const conversationUrl = (id: string) => `${CONTENT}/${id}/conversation.json`;

type RawLine = Omit<LineDto, "audioUrl"> & { audioHash: string };

// The hash in the query makes a re-recorded line a new URL, so saved audio is never stale.
export const linesWithAudio = (id: string, lines: RawLine[]): LineDto[] =>
  lines.map((l) => ({ ...l, audioUrl: `${CONTENT}/${id}/${String(l.n).padStart(2, "0")}.mp3?v=${l.audioHash}` }));

async function json<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

export const listConversations = () => json<ConversationSummary[]>(indexUrl());

export async function getConversation(id: string): Promise<Conversation> {
  const c = await json<Omit<Conversation, "lines"> & { lines: RawLine[] }>(conversationUrl(id));
  return { ...c, lines: linesWithAudio(id, c.lines) };
}
