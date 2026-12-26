import type { Progress } from "./types";

const PROGRESS = "cp.progress.v1";
const PREFS = "cp.prefs.v1";

export type Theme = "light" | "dark";
export type Gap = "short" | "normal" | "long";

export interface Prefs {
  theme: Theme;
  gap: Gap;
  showTranslation: boolean;
  showRomanization: boolean;
  lastId?: string;
}

export const GAP_MS: Record<Gap, number> = { short: 800, normal: 1800, long: 3500 };

export const emptyProgress = (): Progress => ({ plays: 0, lastLine: 0, revealed: false });

export function loadProgress(): Record<string, Progress> {
  try {
    return JSON.parse(localStorage.getItem(PROGRESS) ?? "{}");
  } catch {
    return {};
  }
}
export const saveProgress = (p: Record<string, Progress>) => localStorage.setItem(PROGRESS, JSON.stringify(p));

export function loadPrefs(): Prefs {
  const dark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  const defaults: Prefs = { theme: dark ? "dark" : "light", gap: "normal", showTranslation: true, showRomanization: true };
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(PREFS) ?? "{}") };
  } catch {
    return defaults;
  }
}
export const savePrefs = (p: Prefs) => localStorage.setItem(PREFS, JSON.stringify(p));
