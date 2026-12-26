import type { Conversation, Difficulty, Speaker } from "../domain";
import type { SaveConversationFn, SaveConversationInput } from "../usecases/saveConversation";
import type { ListConversationsFn } from "../usecases/listConversations";
import type { GetConversationFn } from "../usecases/getConversation";
import type { DeleteConversationFn } from "../usecases/deleteConversation";

export class ValidationError extends Error {}
export class NotFoundError extends Error {}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_LINES = 60;

export interface ConversationRoutes {
  create(body: unknown): Promise<unknown>;
  list(): Promise<unknown>;
  get(id: string): Promise<unknown>;
  remove(id: string): Promise<void>;
}

interface Deps {
  save: SaveConversationFn;
  list: ListConversationsFn;
  get: GetConversationFn;
  remove: DeleteConversationFn;
  /** Public base URL used to build audioUrl, e.g. http://localhost:8787 */
  publicBaseUrl: string;
}

const str = (v: unknown, name: string, max = 500): string => {
  if (typeof v !== "string" || !v.trim()) throw new ValidationError(`${name} is required`);
  if (v.length > max) throw new ValidationError(`${name} is too long`);
  return v.trim();
};

const optStr = (v: unknown, name: string, max = 500): string | undefined =>
  v === undefined || v === null || v === "" ? undefined : str(v, name, max);

const parseDifficulty = (v: unknown): Difficulty | undefined => {
  if (v === undefined || v === null || v === "") return undefined;
  if (v !== "easy" && v !== "medium" && v !== "hard") throw new ValidationError('difficulty must be "easy", "medium" or "hard"');
  return v;
};

export function parseCreate(body: unknown): SaveConversationInput {
  if (!body || typeof body !== "object") throw new ValidationError("JSON body required");
  const b = body as Record<string, unknown>;
  if (!Array.isArray(b.lines) || b.lines.length === 0) throw new ValidationError("lines must be a non-empty array");
  if (b.lines.length > MAX_LINES) throw new ValidationError(`at most ${MAX_LINES} lines`);
  const tags = Array.isArray(b.tags) ? b.tags.map((t) => str(t, "tag", 40)) : [];
  return {
    title: str(b.title, "title", 120),
    languageCode: str(b.languageCode, "languageCode", 20),
    languageName: str(b.languageName, "languageName", 60),
    level: optStr(b.level, "level", 40),
    difficulty: parseDifficulty(b.difficulty),
    tags,
    lines: b.lines.map((raw, i) => {
      const l = (raw ?? {}) as Record<string, unknown>;
      const speaker = l.speaker;
      if (speaker !== "A" && speaker !== "B") throw new ValidationError(`lines[${i}].speaker must be "A" or "B"`);
      return {
        speaker: speaker as Speaker,
        text: str(l.text, `lines[${i}].text`),
        translation: str(l.translation, `lines[${i}].translation`),
        romanization: optStr(l.romanization, `lines[${i}].romanization`),
        known: l.known === true,
        audioBase64: str(l.audioBase64, `lines[${i}].audioBase64`, 12_000_000),
      };
    }),
  };
}

export function makeConversationRoutes(d: Deps): ConversationRoutes {
  const withUrls = (c: Conversation) => ({
    ...c,
    lines: c.lines.map(({ audioKey, ...rest }) => ({ ...rest, audioUrl: `${d.publicBaseUrl}/${audioKey}` })),
  });

  const checkId = (id: string) => {
    if (!UUID.test(id)) throw new ValidationError("invalid id");
  };

  return {
    async create(body) {
      return withUrls(await d.save(parseCreate(body)));
    },
    async list() {
      const all = await d.list();
      return all.map((c) => ({
        id: c.id,
        title: c.title,
        languageCode: c.languageCode,
        languageName: c.languageName,
        level: c.level,
        difficulty: c.difficulty,
        knownLines: c.knownLines,
        tags: c.tags,
        lineCount: c.lines.length,
        createdAt: c.createdAt,
      }));
    },
    async get(id) {
      checkId(id);
      const c = await d.get(id);
      if (!c) throw new NotFoundError("conversation not found");
      return withUrls(c);
    },
    async remove(id) {
      checkId(id);
      if (!(await d.remove(id))) throw new NotFoundError("conversation not found");
    },
  };
}
