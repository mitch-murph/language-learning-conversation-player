export const pad = (n: number) => String(n).padStart(2, "0");

/** The title gives the topic away, so it is only shown once the script has been revealed. */
export const displayName = (c: { number: number; title: string }, revealed: boolean | undefined) =>
  revealed ? c.title : `Conversation ${pad(c.number)}`;
