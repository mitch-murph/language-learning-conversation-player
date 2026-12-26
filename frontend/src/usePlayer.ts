import { useCallback, useEffect, useRef, useState } from "react";
import type { LineDto } from "./types";

export type Phase = "speak" | "gap" | null;

interface Options {
  lines: LineDto[];
  gapMs: number;
  loop?: boolean;
  title?: string;
  onFinished?: () => void;
}

/**
 * Plays a conversation line by line with a gap between lines.
 * One reused <audio> element (mobile browsers only allow audio started from a gesture).
 */
export function usePlayer({ lines, gapMs, loop = false, title, onFinished }: Options) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const cfg = useRef({ lines, gapMs, loop, onFinished });
  cfg.current = { lines, gapMs, loop, onFinished };

  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [phase, setPhase] = useState<Phase>(null);
  const [error, setError] = useState(false);
  const [finished, setFinished] = useState(false);
  const [progress, setProgress] = useState(0);

  if (!audio.current && typeof Audio !== "undefined") audio.current = new Audio();

  const halt = useCallback(() => {
    window.clearTimeout(timer.current);
    const a = audio.current;
    if (a) {
      a.onended = null;
      a.onerror = null;
      a.ontimeupdate = null;
      a.pause();
    }
    setPlaying(false);
    setPhase(null);
  }, []);

  const playLine = useCallback((i: number, rate = 1, continuous = true) => {
    const a = audio.current;
    const line = cfg.current.lines[i];
    if (!a || !line) return;
    window.clearTimeout(timer.current);
    a.pause();
    a.src = line.audioUrl;
    a.playbackRate = rate;
    setIndex(i);
    setPlaying(true);
    setPhase("speak");
    setError(false);
    setFinished(false);
    setProgress(0);
    a.ontimeupdate = () => setProgress(a.duration ? a.currentTime / a.duration : 0);
    a.onerror = () => {
      setError(true);
      setPlaying(false);
      setPhase(null);
    };
    a.onended = () => {
      if (!continuous) {
        setPlaying(false);
        setPhase(null);
        return;
      }
      setPhase("gap");
      timer.current = window.setTimeout(() => {
        const next = cfg.current.loop ? i : i + 1;
        if (next < cfg.current.lines.length) playLine(next, 1, true);
        else {
          setPlaying(false);
          setPhase(null);
          setFinished(true);
          cfg.current.onFinished?.();
        }
      }, cfg.current.gapMs);
    };
    a.play().catch(() => {
      setError(true);
      setPlaying(false);
      setPhase(null);
    });
  }, []);

  const pause = halt;
  const toggle = useCallback(() => {
    if (playing) halt();
    else playLine(finished ? 0 : index, 1, true);
  }, [playing, finished, index, halt, playLine]);

  const seek = useCallback(
    (i: number) => {
      const k = Math.max(0, Math.min(cfg.current.lines.length - 1, i));
      setError(false);
      if (playing) playLine(k);
      else setIndex(k);
    },
    [playing, playLine],
  );

  useEffect(() => halt, [halt]);

  // Lock-screen / headset controls
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    ms.metadata = new MediaMetadata({ title: title ?? "Conversation", artist: `Line ${index + 1} of ${lines.length}` });
    ms.setActionHandler("play", () => playLine(index));
    ms.setActionHandler("pause", halt);
    ms.setActionHandler("previoustrack", () => seek(index - 1));
    ms.setActionHandler("nexttrack", () => seek(index + 1));
    return () => {
      for (const a of ["play", "pause", "previoustrack", "nexttrack"] as const) ms.setActionHandler(a, null);
    };
  }, [index, lines.length, title, playLine, halt, seek]);

  return { index, setIndex, playing, phase, error, finished, progress, playLine, pause, toggle, seek, halt };
}
