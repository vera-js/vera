/**
 * **A day's hours as numbers, with no DOM in them**: when an event is on, and how those at one time share the width. Minutes from midnight.
 */

const DAY = 1440;
/** What an event is drawn as where it has no end, or one before its start: a shorter one could not be pressed. */
export const LEAST = 30;

/** `HH:MM` as minutes, `24:00` with it; null for any other text. */
export const minutesOf = (text: string | undefined): number | null => {
  const found = /^([01]\d|2[0-4]):([0-5]\d)$/.exec(text ?? '');
  const minutes = found === null ? DAY + 1 : +found[1] * 60 + +found[2];
  return minutes > DAY ? null : minutes;
};

export const timeOf = (minutes: number): string => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** An event's span in its own day, from what `data-start` and `data-end` hold; null for a whole day's. One that goes on into a later day is on until midnight. */
export const spanOf = (start: string | undefined, end: string | undefined): readonly [from: number, to: number] | null => {
  const from = minutesOf(start);
  if (from === null) return null;
  const to = (end ?? '').length >= 10 ? DAY : (minutesOf(end) ?? 0);
  return [Math.min(from, DAY - LEAST), Math.min(DAY, Math.max(to, Math.min(from, DAY - LEAST) + LEAST))];
};

/**
 * The column of each span, and how many its group has: spans that overlap, also by way of others, share the width. Each takes the first column that is free,
 * in the order of their starts, the longer first. Answers in the order it was given.
 */
export const columnsOf = (spans: readonly (readonly [from: number, to: number])[]): { column: number; columns: number }[] => {
  const order = spans.map((_, index) => index).sort((a, b) => spans[a][0] - spans[b][0] || spans[b][1] - spans[a][1] || a - b);
  const out = spans.map(() => ({ column: 0, columns: 1 }));
  let group: number[] = [];
  /** When each column of the group is free again. */
  let free: number[] = [];
  const close = (): void => {
    for (const index of group) out[index].columns = free.length;
    group = [];
    free = [];
  };
  for (const index of order) {
    const [from, to] = spans[index];
    if (free.every((until) => until <= from)) close();
    const found = free.findIndex((until) => until <= from);
    const column = found === -1 ? free.length : found;
    free[column] = to;
    out[index].column = column;
    group.push(index);
  }
  close();
  return out;
};
