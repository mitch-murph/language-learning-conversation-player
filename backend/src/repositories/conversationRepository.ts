import { mkdir, readdir, readFile, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import type { Conversation } from "../domain";

export interface IConversationRepository {
  save(conversation: Conversation): Promise<void>;
  get(id: string): Promise<Conversation | null>;
  list(): Promise<Conversation[]>;
  delete(id: string): Promise<boolean>;
}

/** One JSON file per conversation. Swappable for DynamoDB later. */
export class FileConversationRepository implements IConversationRepository {
  private readonly dir: string;

  constructor(root: string) {
    this.dir = path.join(root, "conversations");
  }

  private file(id: string): string {
    return path.join(this.dir, `${id}.json`);
  }

  async save(conversation: Conversation): Promise<void> {
    await mkdir(this.dir, { recursive: true });
    await writeFile(this.file(conversation.id), JSON.stringify(conversation, null, 2), "utf8");
  }

  async get(id: string): Promise<Conversation | null> {
    try {
      return JSON.parse(await readFile(this.file(id), "utf8")) as Conversation;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw e;
    }
  }

  async list(): Promise<Conversation[]> {
    await mkdir(this.dir, { recursive: true });
    const names = (await readdir(this.dir)).filter((n) => n.endsWith(".json"));
    const all = await Promise.all(
      names.map(async (n) => JSON.parse(await readFile(path.join(this.dir, n), "utf8")) as Conversation),
    );
    return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async delete(id: string): Promise<boolean> {
    const existing = await this.get(id);
    if (!existing) return false;
    await rm(this.file(id), { force: true });
    return true;
  }
}
