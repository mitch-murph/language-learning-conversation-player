import type { Conversation, ConversationSummary } from "./types";

// Static content: frontend/public/content/index.json + content/<slug>/conversation.json + NN.mp3 (see docs/content-format.md).
// BASE_URL is "/" in dev and "/<repo-name>/" on GitHub Pages.
const CONTENT = `${import.meta.env.BASE_URL}content`;

async function json<T>(path: string): Promise<T> {
  const res = await fetch(`${CONTENT}/${path}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

export const listConversations = () => json<ConversationSummary[]>("index.json");

export async function getConversation(id: string): Promise<Conversation> {
  const c = await json<Omit<Conversation, "lines"> & { lines: Omit<Conversation["lines"][number], "audioUrl">[] }>(`${id}/conversation.json`);
  return { ...c, lines: c.lines.map((l) => ({ ...l, audioUrl: `${CONTENT}/${id}/${String(l.n).padStart(2, "0")}.mp3` })) };
}
