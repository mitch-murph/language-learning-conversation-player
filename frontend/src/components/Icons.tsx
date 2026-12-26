const p = { fill: "currentColor", "aria-hidden": true } as const;
export const PlayIcon = ({ size = 24 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...p}><path d="M7 4l13 8-13 8z" /></svg>
);
export const PauseIcon = ({ size = 24 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...p}><path d="M6 4h4v16H6zM14 4h4v16h-4z" /></svg>
);
export const PrevIcon = ({ size = 28 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...p}><path d="M6 5h2.5v14H6zM20 5v14L10 12z" /></svg>
);
export const NextIcon = ({ size = 28 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...p}><path d="M15.5 5H18v14h-2.5zM4 5l10 7L4 19z" /></svg>
);
export const BackIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
);
