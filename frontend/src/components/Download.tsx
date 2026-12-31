import { useEffect, useState } from "react";
import { canDownload, downloadAll, isDownloading, savedAudio, type Saved } from "../offline";
import type { ConversationSummary } from "../types";

// Once per launch; the list unmounts whenever a conversation is open.
let started = false;

export function Download({ list, onDone }: { list: ConversationSummary[]; onDone: () => void }) {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [problem, setProblem] = useState("");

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

  // Download by itself on opening the app online, and when the connection returns.
  useEffect(() => {
    if (!canDownload) return;
    savedAudio().then(setSaved);
    if (isDownloading() || (!started && navigator.onLine)) {
      started = true;
      void run();
    }
    window.addEventListener("online", run);
    return () => window.removeEventListener("online", run);
  }, []);

  if (!canDownload) return null;

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "0 16px 8px" }}>
      <div role="status" className="mono" style={{ flex: 1, minWidth: 0, fontSize: 12, color: "var(--mu)" }}>
        {problem || (saved && `${Math.min(saved.lines, total)}/${total} lines offline · ${(saved.bytes / 1048576).toFixed(1)} MB`)}
      </div>
      <button onClick={run} disabled={busy}>{busy ? `↻ ${progress || "…"}` : "↓ Download"}</button>
    </div>
  );
}
