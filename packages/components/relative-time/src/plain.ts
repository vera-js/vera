/**
 * **The `./plain` entry: your own `<time data-vera-relative-time>` kept as "3 hours ago", with no element of ours around it and no core.**
 * What the tag has as attributes is on the element itself, each with `data-vera-` before it. Importing this serves the document (its one side effect); `adopt(root)` a shadow
 * root. One that is added later is heard by the start of an animation of nothing, a frame after it is in the page, so nothing watches the page for it.
 */
import { adoptText, watchText, type PlainText } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { createWords, NAMES, update, warn } from './relative-time/words.js';
import { unfollow } from './relative-time/clock.js';
import type { Asking } from './types.js';

export { update };

const MARK = 'data-vera-relative-time';
const PREFIX = 'data-vera-';
const SUBJECT = `[${MARK}]`;

/** On a `<time>`: what writes its words, and the document whose clock it follows. */
const WORDS = '_$veraRelativeTimeWords$';
type Kept = HTMLTimeElement & Asking & { [WORDS]?: ReturnType<typeof createWords> & { doc: Document } };
/** What the clock is given to call, and what it is bound to. */
type Tick = { doc: Document; held: WeakRef<Kept>; heard: () => void };
/**
 * The clock keeps this until the words are next due, a day from now for an old date, and the `<time>` may have left the page long before: so it holds it weakly, and
 * is bound and not made in a scope that holds it (`outlives.ts` in components-utils has why). One put back, or marked again, is heard again.
 */
function onDue(this: Tick): void {
  const time = this.held.deref();
  if (time?.isConnected && time.hasAttribute(MARK)) time._$relativeTimeUpdate$?.();
  else unfollow(this.doc, this.heard);
}
const tickOf = (time: Kept): (() => void) => {
  const tick: Tick = { doc: time.ownerDocument, held: new WeakRef(time), heard: () => {} };
  tick.heard = onDue.bind(tick);
  return tick.heard;
};
const write = (time: Kept): void => {
  const doc = time.ownerDocument;
  if (time[WORDS]?.doc !== doc) {
    time[WORDS]?.stop();
    time[WORDS] = { doc, ...createWords(time, tickOf(time), PREFIX) };
  }
  time[WORDS]!.pass(time);
};

const textOf = (): PlainText<Kept> => {
  return {
    key: '_$relativeTimeUpdate$',
    heard: 'vera-relative-time-heard',
    selector: `time${SUBJECT}`,
    tag: 'vera-relative-time',
    names: ['datetime', ...NAMES.map((name) => `${PREFIX}${name}`)],
    write,
  };
};

/** Serves `root` (a document or a shadow root); asked again, what was added since. */
export const adopt = (root: Document | ShadowRoot): void => {
  const text = textOf();
  const first = adoptText(root, text);
  if (__DEV__ && first)
    watchText(
      root,
      MARK,
      text,
      (time) => {
        warn(SUBJECT, time, time, PREFIX);
      },
      (element) => console.warn(diagnostic('relative-time', SUBJECT, 'relative-time-wrong-element', __DEV__ && PROSE['relative-time-wrong-element'](element.localName))),
    );
};

if (typeof document !== 'undefined') adopt(document);
