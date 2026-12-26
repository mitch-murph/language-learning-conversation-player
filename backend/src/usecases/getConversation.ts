import type { Conversation } from "../domain";
import type { IConversationRepository } from "../repositories/conversationRepository";

export type GetConversationFn = (id: string) => Promise<Conversation | null>;

export function makeGetConversation(repo: IConversationRepository): GetConversationFn {
  return (id) => repo.get(id);
}
