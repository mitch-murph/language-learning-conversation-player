export type Speaker = "A" | "B";
export type Difficulty = "easy" | "medium" | "hard";

export interface Line {
  n: number;
  speaker: Speaker;
  text: string;
  translation: string;
  romanization?: string;
  /** True when this line is taken from the learner's own phrasebook. */
  known?: boolean;
  /** Storage key of this line's audio, e.g. audio/<conversationId>/0.mp3 */
  audioKey: string;
}

export interface Conversation {
  id: string;
  title: string;
  languageCode: string;
  languageName: string;
  level?: string;
  /** easy = mostly phrasebook lines, hard = mostly new. */
  difficulty?: Difficulty;
  /** Number of lines that come from the learner's phrasebook. */
  knownLines?: number;
  tags: string[];
  createdAt: string;
  lines: Line[];
}
