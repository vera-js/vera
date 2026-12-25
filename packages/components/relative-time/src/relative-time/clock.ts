/**
 * **One timer for every relative time in a document**, set for the nearest change and for nothing else. None runs while
 * the document is hidden, and none while nothing is followed; coming back reads everything once.
 */

/**
 * The record every copy of this package shares, under `Symbol.for('vera.relative-time')` on the document (never on
 * `globalThis`, so a popped-out window keeps its own), as `@verajs/hooks/announce`'s is. A contract for life: a field is
 * only ever added, and `v` raised.
 */
type Clock = {
  v: number;
  /** Each follower's refresh, and when it is due. A refresh follows again, or unfollows when nothing is left to change. */
  due: Map<() => void, number>;
  /** The timer while one is set, else 0, and the due time it stands for (kept while hidden, when there is no timer). */
  timer: number;
  at: number;
  /** The one listener, the first copy's, while anything is followed: the document's `visibilitychange` and the window's `focus`. */
  seen: (() => void) | undefined;
  /** The formatters by language, one for the whole page: building one costs far more than using it. */
  formats: Map<string, Intl.RelativeTimeFormat>;
};

const CLOCK = Symbol.for('vera.relative-time');

/** `setTimeout` reads a longer delay as none at all. */
const LONGEST = 2 ** 31 - 1;
/** What falls due within a second is written together, so a long feed wakes the page at most once a second. */
const SHORTEST = 1000;

const clockOf = (doc: Document): Clock =>
  ((doc as Document & { [CLOCK]?: Clock })[CLOCK] ??= { v: 1, due: new Map(), timer: 0, at: Infinity, seen: undefined, formats: new Map() });

const set = (doc: Document, clock: Clock, at: number): void => {
  const win = doc.defaultView;
  win?.clearTimeout(clock.timer);
  clock.timer = 0;
  clock.at = at;
  if (win !== null && at < Infinity && !doc.hidden)
    clock.timer = win.setTimeout(() => run(doc, clock, false), Math.min(Math.max(at - Date.now(), SHORTEST), LONGEST));
};

/** Refreshes what is due (or `all`) and sets the timer for the nearest of the rest. */
const run = (doc: Document, clock: Clock, all: boolean): void => {
  const now = Date.now();
  /** Below every due time, so a refresh that follows again sets no timer of its own. */
  clock.at = -Infinity;
  try {
    /** Taken off before it runs, so one that throws is not first again: the rest are still due, and run at the next timer. */
    for (const [refresh, at] of [...clock.due])
      if (all || at <= now) {
        clock.due.delete(refresh);
        refresh();
      }
  } finally {
    let nearest = Infinity;
    for (const at of clock.due.values()) if (at < nearest) nearest = at;
    set(doc, clock, nearest);
  }
};

/**
 * The document is shown again or hidden, or its window has the focus again. Bound to the document, and not made in `follow`: that has one caller, so a minifier pastes it in there, where a
 * function made for the document would hold the element that was the first to follow (`tests/plain-retention.test.mjs`).
 */
function onSeen(this: Document): void {
  const clock = clockOf(this);
  if (this.hidden) set(this, clock, clock.at);
  else run(this, clock, true);
}

/** Follows `refresh`, due in `delay` milliseconds; called again, it moves that. */
export const follow = (doc: Document, refresh: () => void, delay: number): void => {
  const clock = clockOf(doc);
  const at = Date.now() + delay;
  clock.due.set(refresh, at);
  if (clock.seen === undefined) {
    clock.seen = onSeen.bind(doc);
    doc.addEventListener('visibilitychange', clock.seen);
    /** A machine that slept with the page in view may say nothing else, and a timer may not count the sleep (not measured). */
    doc.defaultView?.addEventListener('focus', clock.seen);
  }
  if (at < clock.at) set(doc, clock, at);
};

/** Stops following `refresh`; the last one takes the timer and the listener with it. */
export const unfollow = (doc: Document, refresh: () => void): void => {
  const clock = clockOf(doc);
  clock.due.delete(refresh);
  if (clock.due.size > 0 || clock.seen === undefined) return;
  set(doc, clock, Infinity);
  doc.removeEventListener('visibilitychange', clock.seen);
  doc.defaultView?.removeEventListener('focus', clock.seen);
  clock.seen = undefined;
};

/** The page's formatter for a language: `auto` says "yesterday" and "now", else "1 day ago". */
export const formatFor = (doc: Document, language: string | undefined, auto: boolean): Intl.RelativeTimeFormat => {
  const { formats } = clockOf(doc);
  const key = `${language ?? ''}|${auto}`;
  let format = formats.get(key);
  if (format === undefined) formats.set(key, (format = new Intl.RelativeTimeFormat(language, { numeric: auto ? 'auto' : 'always' })));
  return format;
};
