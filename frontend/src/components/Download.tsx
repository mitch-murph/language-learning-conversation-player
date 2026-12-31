import { useEffect, useState } from "react";
import { canDownload, downloadAll, savedAudio, type Saved } from "../offline";
import type { ConversationSummary } from "../types";

export function Download({ list, onDone }: { list: ConversationSummary[]; onDone: () => void }) {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [problem, setProblem] = useState("");

  useEffect(() => {
    if (canDownload) savedAudio().then(setSaved);
  }, []);

  if (!canDownload) return null;

  const total = list.reduce((n, c) => n + c.lineCount, 0);

  const run = async () => {
    setBusy(true);
    setProblem("");
    setProgress("");
    try {
      const failed = await downloadAll((done, of) => setProgress(`${done}/${of}`));
      if (failed) setProblem(`${failed} files failed. Tap Download to retry.`);
      onDone();
    } catch {
      setProblem("Couldn't download. Check your connection.");
    }
    setSaved(await savedAudio());
    setBusy(false);
  };

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "0 16px 8px" }}>
      <div role="status" className="mono" style={{ flex: 1, minWidth: 0, fontSize: 12, color: "var(--mu)" }}>
        {problem || (saved && `${Math.min(saved.lines, total)}/${total} lines offline · ${(saved.bytes / 1048576).toFixed(1)} MB`)}
      </div>
      <button onClick={run} disabled={busy}>{busy ? `↻ ${progress || "…"}` : "↓ Download"}</button>
    </div>
  );
}
