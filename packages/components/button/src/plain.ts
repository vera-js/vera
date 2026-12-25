/**
 * **The `./plain` entry: the wait on your own `<button data-vera-button>` or `<a data-vera-button>`, with no element of ours around it and no core.**
 * Importing it listens once on the document (its one side effect); nothing is set up per button. `adopt(root)` listens in a shadow root. The look and the turning
 * mark are `button.css`, which the page links; with no look, `data-vera-look="none"` on the button keeps the mark. Nothing happens where there is no document (a server).
 *
 * **While `data-vera-wait` is on a button every press and every submit of it is refused**, asked at the press, so it holds from the first one, whoever added the
 * button and however. `type` is never changed: a waiting submit button made `type="button"` would stop being the form's default one, and Enter in a field would submit
 * through the next. Its `aria-disabled` and its words need to know when a wait begins, and nothing here watches the page for that: the turning mark is a
 * `::after` with an animation, and its `animationstart` tells the root (measured on Chromium, Firefox and WebKit, for a button added, put back and swapped too).
 * One observer over the document would have cost every `setAttribute` of the page a fifth more in Chromium.
 */
import { want } from '@verajs/hooks/announce';
import { listenIn, tellWait, wordsOf } from '@verajs/components-utils';
import { warnOnce } from '@verajs/shared-utils';
import { watchMarks } from './button/checks.js';
import { PROSE } from './diagnostics.js';
import { ANIMATION, WAITS } from './button/mark.js';

/** On a root: it is listened to, whichever copy of this file did it. On a button: its wait, and whose its `aria-disabled` is. */
const LISTENING = '_$veraButtonPlain$';
const WAITING = '_$veraButtonWait$';
const OURS = '_$veraButtonDisabled$';
interface Marked extends Element { [WAITING]?: unknown; [OURS]?: boolean }
interface Listened extends Node { [LISTENING]?: true }

/**
 * Tells `button` how it stands.
 *
 * **An `aria-disabled` that stands there at its first wait came with the wait, and goes with it**: a server wrote it, or a clone or an `innerHTML` copy of a waiting
 * button carried ours. Ours is off after each wait, so one that stands there at a later wait is the page's, and stays. Taken for the page's the first time, it
 * would leave a button that works called unavailable for good.
 */
const tell = (button: Element): void => {
  const marked = button as Marked;
  const first = marked[WAITING] === undefined;
  const changed = tellWait(button, WAITING, WAITS, want, tell);
  if (changed) {
    marked[OURS] = first || !button.hasAttribute('aria-disabled');
    if (marked[OURS]) button.setAttribute('aria-disabled', 'true');
  } else if (changed === false) {
    button.removeAttribute('data-vera-speaks');
    if (marked[OURS] && button.getAttribute('aria-disabled') === 'true') button.removeAttribute('aria-disabled');
  }
  /** Its own words say more than a labeled spinner in it would, and the default says less: announce lets the button speak for what is inside. */
  if (marked[WAITING]) button.toggleAttribute('data-vera-speaks', wordsOf(button).own);
};

const refuse = (event: Event, button: Element): void => {
  event.preventDefault();
  event.stopImmediatePropagation();
  const root = button.getRootNode() as Listened;
  if (root[LISTENING]) tell(button);
  else if (__DEV__) warnOnce('button', '[data-vera-button]', 'button-root-not-adopted', __DEV__ && PROSE['button-root-not-adopted'](), root);
};

const onEvent = (event: Event): void => {
  if (event.type === 'animationstart') {
    const button = event.target as Element;
    if (ANIMATION.test((event as AnimationEvent).animationName)) tell(button);
    return;
  }
  if (event.type === 'submit') {
    /** A click, a key, Enter in a field and `requestSubmit(button)` alike. */
    const { submitter } = event as SubmitEvent;
    if (submitter?.matches(WAITS)) refuse(event, submitter);
    return;
  }
  /** `auxclick`: a link's middle press opens it in a new tab. Its context menu's "Open in new tab" cannot be refused. */
  if (event.type === 'auxclick' && (event as MouseEvent).button !== 1) return;
  /** On the press's whole path: it may begin in a shadow root inside the button. */
  const button = event.composedPath().find((node) => (node as Element).matches?.(WAITS)) as Element | undefined;
  if (button !== undefined) refuse(event, button);
};

/** Listens in `root` (a document or a shadow root); asked again, what was added since. `button.css` is yours to link in it. */
export const adopt = (root: Document | ShadowRoot): void => {
  /** A press is refused before a listener of the page on the button or around it. */
  const first = listenIn(root, LISTENING, ['click', 'auxclick', 'submit', 'animationstart'], onEvent);
  /** Sent by a server, or added before this file came: their marks may be turning already. */
  for (const button of root.querySelectorAll(WAITS)) tell(button);
  if (__DEV__ && first) watchMarks(root);
};

if (typeof document !== 'undefined') adopt(document);
