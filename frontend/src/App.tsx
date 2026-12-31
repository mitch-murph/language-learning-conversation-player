import { useCallback, useEffect, useState } from "react";
import { getConversation, listConversations } from "./api";
import type { Conversation, ConversationSummary, Progress, View } from "./types";
import { emptyProgress, loadPrefs, loadProgress, savePrefs, saveProgress, type Prefs } from "./storage";
import { Library } from "./screens/Library";
import { Player } from "./screens/Player";
import { Reveal } from "./screens/Reveal";
import { displayName } from "./label";
import { useSwipeBack } from "./useSwipeBack";

function useMedia(query: string) {
  const [m, setM] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setM(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [query]);
  return m;
}

export default function App() {
  const wide = useMedia("(min-width: 900px)");
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const [progress, setProgress] = useState<Record<string, Progress>>(loadProgress);
  const [list, setList] = useState<ConversationSummary[] | null>(null);
  const [error, setError] = useState(false);
  const [conv, setConv] = useState<Conversation | null>(null);
  const [view, setView] = useState<View>("library");
  const [startLine, setStartLine] = useState(0);

  useEffect(() => {
    document.documentElement.dataset.theme = prefs.theme;
    savePrefs(prefs);
  }, [prefs]);
  useEffect(() => saveProgress(progress), [progress]);

  const refresh = useCallback(() => {
    setError(false);
    setList((cur) => (cur?.length ? cur : null)); // keep a loaded list on screen
    listConversations().then(setList).catch(() => { setError(true); setList([]); });
  }, []);
  useEffect(refresh, [refresh]);

  const patchPrefs = (p: Partial<Prefs>) => setPrefs((cur) => ({ ...cur, ...p }));
  const patchProgress = (fn: (p: Progress) => Progress) => {
    if (!conv) return;
    setProgress((all) => ({ ...all, [conv.id]: fn(all[conv.id] ?? emptyProgress()) }));
  };

  const open = async (id: string) => {
    try {
      const c = await getConversation(id);
      setConv(c);
      setStartLine(Math.min(progress[id]?.lastLine ?? 0, c.lines.length - 1));
      setView("player");
      patchPrefs({ lastId: id });
    } catch {
      setError(true);
    }
  };

  const goPlayer = (line: number) => { setStartLine(line); setView("player"); };
  const home = () => setView("library");
  const swipeBack = useSwipeBack(home);

  const showLib = wide || view === "library";
  const showMain = wide || view !== "library";

  return (
    <div className={`shell${wide ? " wide" : ""}`}>
      {showLib && (
        <Library
          list={list}
          error={error}
          progress={progress}
          selectedId={conv?.id ?? null}
          lastId={prefs.lastId}
          theme={prefs.theme}
          onToggleTheme={() => patchPrefs({ theme: prefs.theme === "dark" ? "light" : "dark" })}
          onOpen={open}
          onRefresh={refresh}
          onReveal={(id) => setProgress((all) => ({ ...all, [id]: { ...(all[id] ?? emptyProgress()), revealed: true } }))}
          onHideAll={() => setProgress((all) => Object.fromEntries(Object.entries(all).map(([id, p]) => [id, { ...p, revealed: false }])))}
        />
      )}
      {showMain && (
        <main className="main-col">
          <div className="main-inner" {...(view === "player" ? swipeBack : {})}>
            {!conv || view === "library" ? (
              <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, color: "var(--mu)", padding: 32, textAlign: "center" }}>
                <div style={{ fontSize: 20, fontWeight: 600, color: "var(--tx)" }}>Pick a conversation</div>
                <div>Listen first. Check the script only when you're ready.</div>
              </div>
            ) : view === "player" ? (
              <Player
                conv={conv}
                name={displayName(conv, progress[conv.id]?.revealed)}
                startLine={startLine}
                prefs={prefs}
                onPrefs={patchPrefs}
                onBack={home}
                onReveal={() => { patchProgress((p) => ({ ...p, revealed: true })); setView("reveal"); }}
                onPlayed={() => patchProgress((p) => ({ ...p, plays: p.plays + 1 }))}
                onLine={(line) => patchProgress((p) => (p.lastLine === line ? p : { ...p, lastLine: line }))}
              />
            ) : (
              <Reveal conv={conv} prefs={prefs} onPrefs={patchPrefs} onBack={() => goPlayer(0)} onFinish={home} />
            )}
          </div>
        </main>
      )}
    </div>
  );
}
