/**
 * **What changed between two texts, as edits**, and where two people's edits of one text meet. Pure: no editor is asked.
 *
 * Lines first, so two far edits are two and a caret, or a letter typed, between them stays in its place; then inside each run of changed lines only
 * what differs.
 */
import { ChangeSet } from '@codemirror/state';

/** A stretch of a text, by the places of its two ends. */
export type TextRange = { from: number; to: number };
/** A stretch, and what is put in its place. */
export type TextEdit = TextRange & { insert: string };

/** The most lines put in or taken out that are looked for one by one: the work grows with its square. Past it the whole run is one edit. */
const MOST = 500;

/** Runs of lines: `[from, to)` in the one text, in whose place are `[start, end)` of the other. */
type Run = [from: number, to: number, start: number, end: number];

/** The shortest way from `a` to `b` by whole lines (Myers' greedy algorithm). */
const runsOf = (a: readonly string[], b: readonly string[]): Run[] => {
  const most = Math.min(a.length, b.length);
  let head = 0;
  while (head < most && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < most - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  const n = a.length - head - tail;
  const m = b.length - head - tail;
  if (n === 0 && m === 0) return [];
  const whole: Run[] = [[head, head + n, head, head + m]];
  if (n === 0 || m === 0) return whole;
  const limit = Math.min(MOST, n + m);
  /** How far down `a` each diagonal got, one step in from the end so its neighbors are always there. */
  const far = new Int32Array(2 * limit + 3);
  const zero = limit + 1;
  const down = (way: Int32Array, d: number, k: number): boolean => k === -d || (k !== d && way[zero + k - 1] < way[zero + k + 1]);
  const steps: Int32Array[] = [];
  for (let d = 0; d <= limit; d++) {
    steps.push(far.slice());
    for (let k = -d; k <= d; k += 2) {
      let x = down(far, d, k) ? far[zero + k + 1] : far[zero + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && a[head + x] === b[head + y]) {
        x++;
        y++;
      }
      far[zero + k] = x;
      if (x < n || y < m) continue;
      /** Back the way it came. Two steps with no equal line between them are one run. */
      const runs: Run[] = [];
      let [i, j] = [n, m];
      for (let step = d; step > 0; step--) {
        const way = steps[step];
        const at = i - j;
        const from = down(way, step, at) ? at + 1 : at - 1;
        const [pi, pj] = [way[zero + from], way[zero + from] - from];
        /** The step itself comes first, and the equal lines after it. */
        const [si, sj] = from > at ? [pi, pj + 1] : [pi + 1, pj];
        const next = runs[0];
        if (next !== undefined && next[0] === head + si && next[2] === head + sj) [next[0], next[2]] = [head + pi, head + pj];
        else runs.unshift([head + pi, head + si, head + pj, head + sj]);
        [i, j] = [pi, pj];
      }
      return runs;
    }
  }
  return whole;
};

/** How far two texts are the same from the start, and then from the end. */
const ends = (one: string, other: string): [number, number] => {
  const most = Math.min(one.length, other.length);
  let head = 0;
  while (head < most && one.charCodeAt(head) === other.charCodeAt(head)) head++;
  let tail = 0;
  while (tail < most - head && one.charCodeAt(one.length - 1 - tail) === other.charCodeAt(other.length - 1 - tail)) tail++;
  return [head, tail];
};

/**
 * The smallest replacement that makes `now` of `before`, with one more for each letter around it that only became a capital (a page that writes in
 * capitals), so what is typed between those stays there. It is one: of two edits in a run of lines it holds the text between them too.
 * `fine` is false in a long run.
 */
const within = (before: string, now: string, at: number, fine: boolean): TextEdit[] => {
  const [head, end] = ends(before, now);
  const from = at + head;
  const was = before.slice(head, before.length - end);
  const is = now.slice(head, now.length - end);
  const [low, lowIs] = [was.toLowerCase(), is.toLowerCase()];
  /** Not in a long text, where each piece is one more to keep, nor where a letter's other case is two. */
  if (!fine || low.length !== was.length || lowIs.length !== is.length) return [{ from, to: from + was.length, insert: is }];
  const pieces: TextEdit[] = [];
  const letters = (first: number, last: number, shift: number): void => {
    for (let i = first; i < last; i++) if (was[i] !== is[i + shift]) pieces.push({ from: from + i, to: from + i + 1, insert: is[i + shift] });
  };
  /** Words put around it, or taken off around it, are two edits: what is on the words between them stays. */
  const around = low === '' ? -1 : lowIs.indexOf(low);
  if (around > 0 && around + low.length < lowIs.length) {
    pieces.push({ from, to: from, insert: is.slice(0, around) });
    letters(0, was.length, around);
    pieces.push({ from: from + was.length, to: from + was.length, insert: is.slice(around + was.length) });
    return pieces;
  }
  const inside = lowIs === '' ? -1 : low.indexOf(lowIs);
  if (inside > 0 && inside + lowIs.length < low.length) {
    pieces.push({ from, to: from + inside, insert: '' });
    letters(inside, inside + is.length, -inside);
    pieces.push({ from: from + inside + is.length, to: from + was.length, insert: '' });
    return pieces;
  }
  const [same, tail] = ends(low, lowIs);
  letters(0, same, 0);
  if (same + tail < Math.max(was.length, is.length)) pieces.push({ from: from + same, to: from + was.length - tail, insert: is.slice(same, is.length - tail) });
  letters(was.length - tail, was.length, is.length - was.length);
  return pieces;
};

/** Where each line starts, and one past the end: every line but the last has its break. */
const startsOf = (lines: readonly string[]): number[] => {
  const starts = [0];
  for (const line of lines) starts.push(starts[starts.length - 1] + line.length + 1);
  return starts;
};

/** The edits that make `now` of `before`, in order, none over another. */
export const changesBetween = (before: string, now: string): TextEdit[] => {
  if (before === now) return [];
  const [a, b] = [before.split('\n'), now.split('\n')];
  const [olds, news] = [startsOf(a), startsOf(b)];
  const runs = runsOf(a, b).flatMap(([from, to, start, end]) => {
    const fine = Math.max(olds[to] - olds[from], news[end] - news[start]) <= 1000;
    /** As many lines as before: each is a change of its own, so one beside it is another's to change. */
    if (to - from !== end - start || to - from > MOST) return [{ from, to, start, end, fine }];
    return Array.from({ length: to - from }, (_, i) => ({ from: from + i, to: from + i + 1, start: start + i, end: start + i + 1, fine }));
  });
  return runs.flatMap(({ from, to, start, end, fine }) => {
    /** The last line has no break of its own: such a run takes the one before it, which both texts have. */
    const last = to === a.length && from > 0 ? 1 : 0;
    const at = olds[from] - last;
    return within(before.slice(at, to === a.length ? undefined : olds[to]), now.slice(news[start] - last, end === b.length ? undefined : news[end]), at, fine);
  });
};

/** The lines of `text` an edit touches, and whether it touches none: it puts whole lines in front of the one at `from`. */
const linesOf = (text: string, { from, to, insert }: TextEdit): TextRange & { before: boolean } => {
  const start = from === 0 ? 0 : text.lastIndexOf('\n', from - 1) + 1;
  const whole = from === start && (insert === '' || insert.endsWith('\n'));
  if (from === to && whole) return { from, to, before: true };
  /** Whole lines taken out, or others put in their place, leave the next one as it is. */
  const end = whole && text[to - 1] === '\n' ? to - 1 : text.indexOf('\n', to);
  return { from: start, to: end < 0 ? text.length : end, before: false };
};

/**
 * The edits that put what `text` changed of `base` into `now`, which is `base` with the person's own changes; or, where both changed one line, or put
 * lines at one place, those lines in `now`, each once and in order.
 */
export const mergeOf = (base: string, now: string, text: string): { edits: TextEdit[] } | { clashes: TextRange[] } => {
  const mine = changesBetween(base, now);
  /** What both changed alike is there. */
  const theirs = changesBetween(base, text).filter((one) => !mine.some(({ from, to, insert }) => one.from === from && one.to === to && one.insert === insert));
  const typed = ChangeSet.of(mine, base.length);
  const ours = mine.map((edit) => linesOf(base, edit));
  const clashes: TextRange[] = [];
  const edits: TextEdit[] = [];
  for (const edit of theirs) {
    const their = linesOf(base, edit);
    for (const our of ours) {
      const [lines, other] = their.before ? [their, our] : [our, their];
      if (lines.before && !other.before ? lines.from <= other.from || lines.from > other.to : their.from > our.to || our.from > their.to) continue;
      const [from, to] = [typed.mapPos(Math.min(their.from, our.from), -1), typed.mapPos(Math.max(their.to, our.to), 1)];
      const last = clashes[clashes.length - 1];
      if (last !== undefined && from <= last.to) [last.from, last.to] = [Math.min(last.from, from), Math.max(last.to, to)];
      else clashes.push({ from, to });
    }
    /** At one place, whole lines go in front of a letter typed at the start of the next, whoever put them. */
    const from = typed.mapPos(edit.from, their.before ? -1 : 1);
    edits.push({ from, to: edit.from === edit.to ? from : typed.mapPos(edit.to, -1), insert: edit.insert });
  }
  return clashes.length > 0 ? { clashes } : { edits };
};
