/**
 * **The `./plain` entry: a ring, a buffer, a value text and one word at the end, on your own `<progress data-vera-progress>`, with no element of ours around it and no core.**
 * The look is `progress.css` alone, and a plain bar needs nothing else. Importing this listens once on the document (its one side effect); `adopt(root)` in a shadow
 * root. A bar is heard by the start of an animation of nothing in `progress.css`, and only one that asks for something is; from there one observer on it follows its value.
 */
import { listenIn } from '@verajs/components-utils';
import { watchMarks } from './progress/checks.js';
import { ANIMATION, SERVED, VALUE_IN } from './progress/mark.js';
import { draw, follow, seenNone, write } from './progress/value.js';
import type { Seen } from './types.js';

/** On a root: it is listened to. On a bar: what was seen of it. Either by whichever copy of this file came first. */
const LISTENING = '_$veraProgressPlain$';
interface Bar extends HTMLProgressElement { [LISTENING]?: Seen }
const FOLLOWED = ['value', 'max', 'lang', 'data-vera-shape', 'data-vera-buffer', 'data-vera-unit', VALUE_IN];

const refresh = (bar: Bar): void => {
  if (!bar.hasAttribute('data-vera-progress')) return;
  const seen = bar[LISTENING]!;
  draw(bar, bar.getAttribute('data-vera-shape') === 'circle', bar.getAttribute('data-vera-buffer'));
  const id = bar.getAttribute(VALUE_IN);
  /** None in a bar that is out of the page. */
  const part = id && (bar.getRootNode() as Partial<Document>).getElementById?.(id);
  if (part) write('[data-vera-progress]', seen, bar, part, bar.getAttribute('data-vera-unit') ?? '');
  follow(bar, seen, bar, bar.getAttribute('data-vera-done'));
};

/** Follows `bar` from now on: a value written many times a second is one read of it for each task. */
const serve = (bar: Bar): void => {
  if (bar.closest('vera-progress') !== null) return;
  if (bar[LISTENING] === undefined) {
    bar[LISTENING] = seenNone();
    new MutationObserver(() => refresh(bar)).observe(bar, { attributeFilter: FOLLOWED });
  }
  refresh(bar);
};

const onStart = (event: Event): void => {
  if ((event as AnimationEvent).animationName === ANIMATION) serve(event.target as Bar);
};

/** Listens in `root` (a document or a shadow root); asked again, what was added since. `progress.css` is yours to link in it. */
export const adopt = (root: Document | ShadowRoot): void => {
  const first = listenIn(root, LISTENING, ['animationstart'], onStart);
  /** Sent by a server, or added before this file came. */
  for (const bar of root.querySelectorAll<Bar>(SERVED)) serve(bar);
  if (__DEV__ && first) watchMarks(root);
};

if (typeof document !== 'undefined') adopt(document);
