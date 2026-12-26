import type { IAudioStore } from "../services/audioStore";
import type { IConversationRepository } from "../repositories/conversationRepository";

export type DeleteConversationFn = (id: string) => Promise<boolean>;

export function makeDeleteConversation(audio: IAudioStore, repo: IConversationRepository): DeleteConversationFn {
  return async (id) => {
    const removed = await repo.delete(id);
    if (removed) await audio.deleteConversation(id);
    return removed;
  };
}
