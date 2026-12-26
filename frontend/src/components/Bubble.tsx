import type { LineDto } from "../types";
import { PauseIcon, PlayIcon } from "./Icons";

interface Props {
  line: LineDto;
  lang: string;
  /** This line is the current one. */
  active: boolean;
  /** Audio is playing right now (vs paused or in the gap). */
  playing: boolean;
  /** 0..1 progress through the current clip. */
  progress: number;
  revealed: boolean;
  showTranslation: boolean;
  showRomanization: boolean;
  flag?: string;
  onPlay: () => void;
  onToggle?: () => void;
}

const BARS = 26;
const bar = (n: number, i: number) => 6 + ((n * 7 + i * 13 + ((i * i) % 5) * 3) % 17);

const EyeIcon = ({ off }: { off: boolean }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
    {off && <path d="M4 4l16 16" />}
  </svg>
);

/** One line of the dialogue as a chat bubble holding an audio box. Speaker is shown by side + tail, not letters. */
export function Bubble({ line, lang, active, playing, progress, revealed, showTranslation, showRomanization, flag, onPlay, onToggle }: Props) {
  const left = line.speaker === "A";
  const n = line.n + 1;
  return (
    <div className={`row ${left ? "left" : "right"}`}>
      <div className={`bubble ${left ? "l" : "r"}${active ? " active" : ""}`} data-line={line.n}>
        <div className="audio-box">
          <button
            className={active && playing ? "main" : ""}
            onClick={onPlay}
            aria-label={active && playing ? `Restart line ${n}` : `Play line ${n}`}
            style={{ width: 48, height: 48, borderRadius: 24, padding: 0, flexShrink: 0 }}
          >
            {active && playing ? <PauseIcon size={20} /> : <PlayIcon size={20} />}
          </button>
          <div className="wave" aria-hidden="true">
            {Array.from({ length: BARS }, (_, i) => (
              <span key={i} style={{ height: bar(line.n, i), background: active && i / BARS < progress ? "var(--ac)" : "var(--mu)", opacity: active && i / BARS < progress ? 1 : 0.45 }} />
            ))}
          </div>
          <span className="mono" style={{ fontSize: 12, color: "var(--mu)", flexShrink: 0 }}>{String(n).padStart(2, "0")}</span>
          {onToggle && (
            <button className="bare" onClick={onToggle} aria-pressed={revealed} aria-label={revealed ? `Hide text of line ${n}` : `Show text of line ${n}`} style={{ padding: 0, flexShrink: 0 }}>
              <EyeIcon off={revealed} />
            </button>
          )}
        </div>
        {revealed && (
          <div className="bubble-text">
            <span lang={lang} className="tl" style={{ display: "block", fontSize: 20, fontWeight: 500 }}>{line.text}</span>
            {showRomanization && line.romanization && <span style={{ display: "block", fontSize: 13, color: "var(--mu)", fontWeight: 400 }}>{line.romanization}</span>}
            {showTranslation && <span style={{ display: "block", fontSize: 15, fontWeight: 400, lineHeight: 1.5 }}>{line.translation}</span>}
            {line.known && <span className="known-tag">From your phrasebook</span>}
          </div>
        )}
        {flag && <div style={{ fontSize: 13, fontWeight: 600, paddingTop: 4 }}>{flag}</div>}
      </div>
    </div>
  );
}
