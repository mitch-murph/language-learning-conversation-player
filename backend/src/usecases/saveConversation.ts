import { randomUUID } from "node:crypto";
import type { Conversation, Difficulty, Line, Speaker } from "../domain";
import type { IAudioStore } from "../services/audioStore";
import type { IConversationRepository } from "../repositories/conversationRepository";

export interface SaveConversationInput {
  title: string;
  languageCode: string;
  languageName: string;
  level?: string;
  difficulty?: Difficulty;
  tags: string[];
  lines: {
    speaker: Speaker;
    text: string;
    translation: string;
    romanization?: string;
    known?: boolean;
    audioBase64: string;
  }[];
}

export type SaveConversationFn = (input: SaveConversationInput) => Promise<Conversation>;

export function makeSaveConversation(audio: IAudioStore, repo: IConversationRepository): SaveConversationFn {
  return async (input) => {
    const id = randomUUID();
    const lines: Line[] = await Promise.all(
      input.lines.map(async (l, n) => ({
        n,
        speaker: l.speaker,
        text: l.text,
        translation: l.translation,
        romanization: l.romanization,
        known: l.known || undefined,
        audioKey: await audio.save(id, n, Buffer.from(l.audioBase64, "base64")),
      })),
    );
    const conversation: Conversation = {
      id,
      title: input.title,
      languageCode: input.languageCode,
      languageName: input.languageName,
      level: input.level,
      difficulty: input.difficulty,
      knownLines: lines.filter((l) => l.known).length,
      tags: input.tags,
      createdAt: new Date().toISOString(),
      lines,
    };
    await repo.save(conversation);
    return conversation;
  };
}
