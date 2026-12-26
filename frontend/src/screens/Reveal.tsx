import type { Conversation } from "../types";
import type { Prefs } from "../storage";
import { GAP_MS } from "../storage";
import { usePlayer } from "../usePlayer";
import { BackIcon } from "../components/Icons";
import { Bubble } from "../components/Bubble";


interface Props {
  conv: Conversation;
  prefs: Prefs;
  onPrefs: (p: Partial<Prefs>) => void;
  onBack: () => void;
  onFinish: () => void;
}

export function Reveal({ conv, prefs, onPrefs, onBack, onFinish }: Props) {
  const p = usePlayer({ lines: conv.lines, gapMs: GAP_MS[prefs.gap], title: conv.title });
  const lang = conv.languageCode.split("-")[0];

  return (
    <>
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px 6px" }}>
        <button className="bare" onClick={() => { p.halt(); onBack(); }} aria-label="Back" style={{ padding: 0 }}><BackIcon /></button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 17, fontWeight: 600 }}>{conv.title}</div>
          <div style={{ fontSize: 12, color: "var(--mu)" }}>Full script</div>
        </div>
        <button onClick={() => p.playLine(0, 1, true)}>Play all</button>
      </div>

      <div style={{ display: "flex", gap: 8, padding: "4px 16px 8px" }}>
        <button className={prefs.showTranslation ? "on" : ""} aria-pressed={prefs.showTranslation} onClick={() => onPrefs({ showTranslation: !prefs.showTranslation })} style={{ flex: 1 }}>
          {prefs.showTranslation ? "✓ Translation" : "Translation"}
        </button>
        <button className={prefs.showRomanization ? "on" : ""} aria-pressed={prefs.showRomanization} onClick={() => onPrefs({ showRomanization: !prefs.showRomanization })} style={{ flex: 1 }}>
          {prefs.showRomanization ? "✓ Romanization" : "Romanization"}
        </button>
      </div>

      <div className="scroll">
        <div className="chat">
          {conv.lines.map((l) => {
            return (
              <Bubble
                key={l.n}
                line={l}
                lang={lang}
                active={p.index === l.n && (p.playing || p.progress > 0)}
                playing={p.playing}
                progress={p.index === l.n ? p.progress : 0}
                revealed
                showTranslation={prefs.showTranslation}
                showRomanization={prefs.showRomanization}
                onPlay={() => p.playLine(l.n, 1, false)}
              />
            );
          })}
        </div>
      </div>

      <div style={{ padding: "10px 16px 20px", display: "flex", gap: 8, borderTop: "1px solid var(--ln)" }}>
        <button onClick={() => { p.halt(); onBack(); }} style={{ flex: 1, minHeight: 56 }}>Listen again</button>
        <button className="main" onClick={() => { p.halt(); onFinish(); }} style={{ flex: 1, minHeight: 56 }}>Done</button>
      </div>
    </>
  );
}
