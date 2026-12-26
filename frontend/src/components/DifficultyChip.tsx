import type { Difficulty } from "../types";

const LABEL: Record<Difficulty, string> = { easy: "Easy", medium: "Medium", hard: "Hard" };

export const difficultyRank = (d?: Difficulty) => (d === "easy" ? 0 : d === "medium" ? 1 : d === "hard" ? 2 : 3);

/** Small coloured pill for a conversation's difficulty. Renders nothing for unlabelled conversations. */
export function DifficultyChip({ difficulty }: { difficulty?: Difficulty }) {
  if (!difficulty) return null;
  return <span className={`chip ${difficulty}`}>{LABEL[difficulty]}</span>;
}
