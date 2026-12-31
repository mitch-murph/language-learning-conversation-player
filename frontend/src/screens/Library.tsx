import { useMemo, useState } from "react";
import type { ConversationSummary, Progress } from "../types";
import type { Theme } from "../storage";
import { PlayIcon } from "../components/Icons";
import { DifficultyChip } from "../components/DifficultyChip";
import { Download } from "../components/Download";
import { displayName, pad } from "../label";

interface Props {
  list: ConversationSummary[] | null;
  error: boolean;
  progress: Record<string, Progress>;
  selectedId: string | null;
  lastId?: string;
  theme: Theme;
  onToggleTheme: () => void;
  onOpen: (id: string) => void;
  onRefresh: () => void;
  /** Show one conversation's name without opening its script. */
  onReveal: (id: string) => void;
  onHideAll: () => void;
}

export function Library({ list, error, progress, selectedId, lastId, theme, onToggleTheme, onOpen, onRefresh, onReveal, onHideAll }: Props) {
  const [lang, setLang] = useState("All");

  const languages = useMemo(() => [...new Set((list ?? []).map((c) => c.languageName))].sort(), [list]);
  const shown = useMemo(() => (list ?? [])
      .filter((c) => lang === "All" || c.languageName === lang)
      .sort((a, b) => a.languageName.localeCompare(b.languageName) || a.number - b.number), [list, lang]);
  const last = (list ?? []).find((c) => c.id === lastId);
  const anyRevealed = (list ?? []).some((c) => progress[c.id]?.revealed);

  return (
    <nav className="lib" aria-label="Library">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 16px 8px" }}>
        <h1 style={{ fontSize: 26, fontWeight: 600 }}>Library</h1>
        <button className="bare" onClick={onToggleTheme}>{theme === "dark" ? "Light" : "Dark"}</button>
      </div>

      <div style={{ display: "flex", gap: 8, padding: "0 16px 8px" }}>
        <select className="pick" aria-label="Language" value={lang} onChange={(e) => setLang(e.target.value)} style={{ flex: 1, minWidth: 0 }}>
          <option value="All">All languages</option>
          {languages.map((l) => <option key={l}>{l}</option>)}
        </select>
        <button onClick={onHideAll} disabled={!anyRevealed}>Hide all</button>
      </div>

      {list && list.length > 0 && <Download list={list} onDone={onRefresh} />}

      <div className="scroll" style={{ padding: "0 16px 12px" }}>
        {list === null && !error && (
          <div role="status" aria-label="Loading conversations" style={{ color: "var(--mu)", padding: "16px 0" }}>
            Loading conversations…
            {[0, 1, 2, 3].map((i) => (
              <div key={i} style={{ padding: "14px 0", borderBottom: "1px solid var(--ln)", display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ height: 18, width: `${46 + i * 6}%`, background: "var(--s2)", borderRadius: 6 }} />
                <div style={{ height: 14, width: `${70 - i * 4}%`, background: "var(--s2)", borderRadius: 6 }} />
              </div>
            ))}
          </div>
        )}

        {error && (
          <div role="alert" style={{ padding: "32px 8px", textAlign: "center", display: "flex", flexDirection: "column", gap: 12, alignItems: "center" }}>
            <h2 style={{ fontSize: 20, fontWeight: 600 }}>Can't load conversations</h2>
            <div style={{ color: "var(--mu)", lineHeight: 1.5 }}>Check your connection, then try again.</div>
            <button className="main" onClick={onRefresh} style={{ minWidth: 180 }}>Try again</button>
          </div>
        )}

        {list && list.length === 0 && (
          <div style={{ padding: "32px 8px", textAlign: "center", display: "flex", flexDirection: "column", gap: 12, alignItems: "center" }}>
            <h2 style={{ fontSize: 20, fontWeight: 600 }}>No conversations yet</h2>
            <div style={{ color: "var(--mu)", lineHeight: 1.5 }}>Ask Claude to generate one, then rebuild.</div>
            <button className="main" onClick={onRefresh} style={{ minWidth: 180 }}>Refresh</button>
          </div>
        )}

        {list && list.length > 0 && shown.length === 0 && (
          <div style={{ padding: "32px 8px", textAlign: "center", color: "var(--mu)" }}>Nothing in this language yet.</div>
        )}

        {shown.map((c) => (
          <div key={c.id} className={`conv-item${c.id === selectedId ? " active" : ""}`}>
          <button className="conv-row" onClick={() => onOpen(c.id)}>
            <span style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <span aria-hidden="true" className="mono" style={{ fontSize: 24, color: "var(--mu)", fontWeight: 400 }}>{pad(c.number)}</span>
              <span style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
                <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 17, fontWeight: 600 }}>{displayName(c, progress[c.id]?.revealed)}</span>
                  <DifficultyChip difficulty={c.difficulty} />
                </span>
                <span style={{ fontSize: 13, color: "var(--mu)", fontWeight: 400 }}>
                  {c.languageName} · {c.lineCount} lines
                  {c.difficulty && c.knownLines !== undefined ? ` · ${c.knownLines}/${c.lineCount} from your phrasebook` : ""}
                </span>
              </span>
            </span>
          </button>
          {!progress[c.id]?.revealed && (
            <button className="bare" onClick={() => onReveal(c.id)} aria-label={`Reveal the name of conversation ${pad(c.number)}, ${c.languageName}`}>Reveal</button>
          )}
          </div>
        ))}
      </div>

      {last && (
        <div style={{ padding: "8px 12px 20px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, background: "var(--sf)", border: "1px solid var(--ln)", borderRadius: 20, padding: "10px 10px 10px 16px" }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 12, color: "var(--mu)" }}>Continue</div>
              <div style={{ fontWeight: 600 }}>{displayName(last, progress[last.id]?.revealed)}</div>
              <div className="mono" style={{ fontSize: 12, color: "var(--mu)" }}>
                line {String((progress[last.id]?.lastLine ?? 0) + 1).padStart(2, "0")} / {last.lineCount}
              </div>
            </div>
            <button className="main" onClick={() => onOpen(last.id)} aria-label={`Continue ${displayName(last, progress[last.id]?.revealed)}`} style={{ width: 56, height: 56, borderRadius: 28, padding: 0 }}>
              <PlayIcon />
            </button>
          </div>
        </div>
      )}
    </nav>
  );
}
