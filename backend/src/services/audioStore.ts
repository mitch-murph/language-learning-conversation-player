import { mkdir, writeFile, rm } from "node:fs/promises";
import path from "node:path";

export interface IAudioStore {
  /** Stores one line's MP3 and returns its storage key. */
  save(conversationId: string, n: number, bytes: Buffer): Promise<string>;
  deleteConversation(conversationId: string): Promise<void>;
}

/** Local-disk implementation. Files are served by the HTTP layer under /audio. */
export class FileAudioStore implements IAudioStore {
  constructor(private readonly root: string) {}

  async save(conversationId: string, n: number, bytes: Buffer): Promise<string> {
    const key = `audio/${conversationId}/${n}.mp3`;
    const file = path.join(this.root, key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, bytes);
    return key;
  }

  async deleteConversation(conversationId: string): Promise<void> {
    await rm(path.join(this.root, "audio", conversationId), { recursive: true, force: true });
  }
}
