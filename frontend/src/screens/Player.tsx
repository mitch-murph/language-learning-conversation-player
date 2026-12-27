import { useEffect, useRef, useState } from "react";
import type { Conversation } from "../types";
import { GAP_MS, type Gap, type Prefs } from "../storage";
import { usePlayer } from "../usePlayer";
import { useShortcuts } from "../useShortcuts";
import { Sheet } from "../components/Sheet";
import { Bubble } from "../components/Bubble";
import { BackIcon, NextIcon, PauseIcon, PlayIcon, PrevIcon } from "../components/Icons";
import { DifficultyChip } from "../components/DifficultyChip";

interface Props {
  conv: Conversation;
  /** What to call it: the title only once revealed (also used on the lock screen). */
  name: string;
  startLine: number;
  prefs: Prefs;
  onPrefs: (p: Partial<Prefs>) => void;
  onBack: () => void;
  onReveal: () => void;
  onPlayed: () => void;
  onLine: (line: number) => void;
}

export function Player({ conv, name, startLine, prefs, onPrefs, onBack, onReveal, onPlayed, onLine }: Props) {
  const [loop, setLoop] = useState(false);
  const [more, setMore] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [shown, setShown] = useState<Set<number>>(new Set());
  const thread = useRef<HTMLDivElement>(null);
  const p = usePlayer({ lines: conv.lines, gapMs: GAP_MS[prefs.gap], loop, title: name, onFinished: onPlayed });
  const { setIndex } = p;

  useEffect(() => setIndex(startLine), [conv.id, startLine, setIndex]);
  useEffect(() => onLine(p.index), [p.index]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the current bubble in view while playing.
  useEffect(() => {
    const el = thread.current?.querySelector(`[data-line="${p.index}"]`);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
  }, [p.index]);

  const lang = conv.languageCode.split("-")[0];
  const talking = p.playing && p.phase === "speak" && !p.error;
  const state = p.error
    ? "Audio error"
    : talking
      ? "Listening…"
      : p.playing
        ? "Your turn: say it back"
        : p.finished
          ? "Finished"
          : "Paused";

  const toggle = (n: number) =>
    setShown((s) => {
      const next = new Set(s);
      if (next.has(n)) next.delete(n);
      else next.add(n);
      return next;
    });

  useShortcuts(
    {
      Space: p.toggle,
      ArrowRight: () => p.seek(p.index + 1),
      ArrowLeft: () => p.seek(p.index - 1),
      ArrowDown: () => p.seek(p.index + 1),
      ArrowUp: () => p.seek(p.index - 1),
      r: () => p.playLine(p.index),
      s: () => p.playLine(p.index, 0.7),
      e: () => toggle(p.index),
      l: () => setLoop((v) => !v),
    },
    !more && !confirm,
  );

  return (
    <>
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px 6px" }}>
        <button className="bare" onClick={onBack} aria-label="Back" style={{ padding: 0 }}><BackIcon /></button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 17, fontWeight: 600 }}>{name}</span>
            <DifficultyChip difficulty={conv.difficulty} />
          </div>
          <div style={{ fontSize: 12, color: "var(--mu)" }}>Line {p.index + 1} of {conv.lines.length}</div>
        </div>
      </div>

      <div className="scroll" ref={thread}>
        <div className="chat" role="list" aria-label="Conversation">
          {conv.lines.map((l) => (
            <Bubble
              key={l.n}
              line={l}
              lang={lang}
              active={l.n === p.index}
              playing={p.playing && talking}
              progress={l.n === p.index ? p.progress : 0}
              revealed={shown.has(l.n)}
              showTranslation={prefs.showTranslation}
              showRomanization={prefs.showRomanization}
              onPlay={() => p.playLine(l.n)}
              onToggle={() => toggle(l.n)}
            />
          ))}
        </div>
      </div>

      {p.error && (
        <div role="alert" style={{ margin: "0 16px 8px", display: "flex", alignItems: "center", gap: 8, padding: "8px 8px 8px 14px", border: "2px solid var(--tx)", borderRadius: 16, background: "var(--sf)" }}>
          <span style={{ flex: 1, fontSize: 14 }}><b>! Line {p.index + 1} didn't load.</b> Playback is paused.</span>
          <button onClick={() => p.playLine(p.index)}>Retry</button>
          <button onClick={() => p.seek(p.index + 1)}>Skip</button>
        </div>
      )}

      <div className="dock">
        <div aria-live="polite" className="dock-state">{state}</div>
        <div aria-hidden="true" className="dock-ticks">
          {conv.lines.map((l) => (
            <span key={l.n} style={{ flex: 1, height: l.n === p.index ? 8 : 4, borderRadius: 2, alignSelf: "flex-end", background: l.n === p.index ? "var(--ac)" : l.n < p.index ? "var(--tx)" : "var(--ln)", transition: "height 120ms ease-out" }} />
          ))}
        </div>
        <div className="dock-body">
          <div className="dock-actions">
            <button className="bare" onClick={() => p.playLine(p.index)}>Replay</button>
            <button className="bare" onClick={() => p.playLine(p.index, 0.7)}>Slow</button>
            <button className={loop ? "on" : "bare"} aria-pressed={loop} onClick={() => setLoop(!loop)}>Loop</button>
            <button className="bare" onClick={() => setMore(true)}>More</button>
          </div>
          <div className="dock-main">
            <button className="skip" onClick={() => p.seek(p.index - 1)} aria-label="Previous line"><PrevIcon /></button>
            <button className="main play" onClick={p.toggle} aria-label={p.playing ? "Pause" : "Play"}>
              {p.playing ? <PauseIcon size={34} /> : <PlayIcon size={34} />}
            </button>
            <button className="skip" onClick={() => p.seek(p.index + 1)} aria-label="Next line"><NextIcon /></button>
          </div>
        </div>
        <div className="hint">
          <kbd>Space</kbd> play · <kbd>←</kbd><kbd>→</kbd> line · <kbd>R</kbd> replay · <kbd>S</kbd> slow · <kbd>E</kbd> show text · <kbd>L</kbd> loop
        </div>
      </div>

      {more && (
        <Sheet label="More options" onClose={() => setMore(false)}>
          <button className={loop ? "on" : ""} aria-pressed={loop} onClick={() => setLoop(!loop)} style={{ minHeight: 56 }}>
            {loop ? "✓ Looping this line" : "Loop this line"}
          </button>
          <div style={{ fontSize: 13, color: "var(--mu)" }}>Gap between lines</div>
          <div role="group" aria-label="Gap between lines" style={{ display: "flex", gap: 8 }}>
            {(["short", "normal", "long"] as Gap[]).map((g) => (
              <button key={g} className={prefs.gap === g ? "on" : ""} aria-pressed={prefs.gap === g} onClick={() => onPrefs({ gap: g })} style={{ flex: 1 }}>
                {g[0].toUpperCase() + g.slice(1)}
              </button>
            ))}
          </div>
          <button style={{ minHeight: 56 }} onClick={() => { p.halt(); setMore(false); setConfirm(true); }}>Reveal full script</button>
          <button className="main" style={{ minHeight: 56 }} onClick={() => setMore(false)}>Done</button>
        </Sheet>
      )}

      {confirm && (
        <Sheet label="Reveal the whole script?" onClose={() => setConfirm(false)}>
          <div style={{ fontSize: 22, fontWeight: 600 }}>Reveal the whole script?</div>
          <div style={{ color: "var(--mu)", lineHeight: 1.5, paddingBottom: 8 }}>
            All {conv.lines.length} lines, with translation. This also shows the conversation's name in your library.
          </div>
          <button className="main" style={{ minHeight: 60 }} onClick={() => setConfirm(false)}>Keep listening</button>
          <button style={{ minHeight: 56 }} onClick={() => { setConfirm(false); onReveal(); }}>Reveal all</button>
        </Sheet>
      )}
    </>
  );
}
