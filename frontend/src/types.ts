export type Speaker = "A" | "B";
export type Difficulty = "easy" | "medium" | "hard";

export interface LineDto {
  n: number;
  speaker: Speaker;
  text: string;
  translation: string;
  romanization?: string;
  known?: boolean;
  audioUrl: string;
}

export interface ConversationSummary {
  id: string;
  /** Stable per-language number; shown in place of the title until the script is revealed. */
  number: number;
  title: string;
  languageCode: string;
  languageName: string;
  level?: string;
  difficulty?: Difficulty;
  knownLines?: number;
  tags: string[];
  lineCount: number;
  createdAt: string;
}

export interface Conversation extends Omit<ConversationSummary, "lineCount"> {
  lines: LineDto[];
}

export interface Progress {
  plays: number;
  lastLine: number;
  revealed: boolean;
}

export type View = "library" | "player" | "reveal";
