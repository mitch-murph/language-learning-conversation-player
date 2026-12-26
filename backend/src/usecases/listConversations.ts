import type { Conversation } from "../domain";
import type { IConversationRepository } from "../repositories/conversationRepository";

export type ListConversationsFn = () => Promise<Conversation[]>;

export function makeListConversations(repo: IConversationRepository): ListConversationsFn {
  return () => repo.list();
}
