/**
 * **When a poll asks again, as pure rules**: the shared fixture's (`docs/directives-spec/fixtures/polling-rhythm.json`),
 * one function for each of its tables. Times are milliseconds.
 */

const UNIT = { ms: 1, s: 1e3, m: 6e4, h: 36e5 } as const;
/** The longest wait a timer takes; a longer one would fire at once. */
const LONGEST = 2 ** 31 - 1;

/** `30s`, `2m`, `1h`, `500` or `500ms`; null for anything else. */
export const span = (text: string): number | null => {
  const [, count, unit = 'ms'] = /^([1-9]\d{0,6})(ms|s|m|h)?$/.exec(text.trim()) ?? [];
  return count ? Math.min(+count * UNIT[unit as keyof typeof UNIT], LONGEST) : null;
};

/** `30s 2m 5m`: each wait in turn; null when one of them is no span. */
export const rhythmOf = (text: string): readonly number[] | null => {
  const waits = text.trim().split(/\s+/).map(span);
  return waits.includes(null) ? null : (waits as number[]);
};

/** News starts the rhythm again; a quiet or a failed answer steps on, and the last wait repeats. */
export const nextStep = (step: number, isNews: boolean, length: number): number => (isNews ? 0 : Math.min(step + 1, length - 1));

/** What input makes of the wait that is left: the first wait, when that is shorter; null leaves it alone. */
export const cappedWait = (left: number, first: number): number | null => (left > first ? first : null);

/** What is left of the first wait since the last answer: 0 asks now. */
export const catchUpWait = (since: number, first: number): number => Math.max(0, first - since);
