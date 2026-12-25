/**
 * **The `./plain` entry: an alert on your own `<div data-vera-alert data-vera-variant="warning">`, with no element of ours and no core.** The look is `alert.css`, which the page
 * links. Importing this listens once on the document (its one side effect); `adopt(root)` in a shadow root. One that stands in the page then was served with it and says
 * nothing; one that comes later is heard by the start of an animation of nothing in `alert.css`, a frame after it, and one observer on it hears it hidden and shown.
 */
import { adoptRules, isNews, listenIn, markEntering, watchMarked } from '@verajs/components-utils';
import { markWord, nameBy, say, warn, WORD } from './alert/box.js';
import { CLOSE, closeAlert, ENTERING } from './alert/close.js';
import { wordOf } from './alert/decide.js';
import { ANIMATION, COMES, IN, PLAIN } from './alert/mark.js';

/** On a root: it is listened to. On an alert: it is served. Either by whichever copy of this file came first. */
const LISTENING = '_$veraAlertPlain$';
interface Served extends HTMLElement { [LISTENING]?: true }
const LABEL = 'data-vera-variant-label';

const wordFor = (box: Element): string => wordOf(box.getAttribute('data-vera-variant'), box.getAttribute(LABEL));

const serve = (box: Served, standing: boolean): void => {
  /** The tag marks itself. */
  if (box[LISTENING] || box.closest('vera-alert') !== null) return;
  box[LISTENING] = true;
  const write = (element: Element, name: string, value: string | null): void => (value === null ? element.removeAttribute(name) : element.setAttribute(name, value));
  let named: Element | null | undefined;
  let word = '';
  let wordAt: Element | null = null;
  const read = (): void => {
    named = nameBy(box, named, write);
    word = wordFor(box);
    wordAt = markWord(box, word, wordAt);
  };
  read();
  if (!box.hasAttribute('role')) box.setAttribute('role', 'group');
  box.setAttribute(IN, '');
  const speak = (came: boolean): void => say(box, word, box.getAttribute('data-vera-say'), came);
  speak(standing);
  let wasHidden = box.hidden;
  new MutationObserver(() => {
    if (!box.matches(PLAIN)) return;
    read();
    if (wasHidden && !box.hidden) {
      markEntering(box, ENTERING);
      speak(false);
    }
    wasHidden = box.hidden;
  }).observe(box, { attributeFilter: ['hidden', 'data-vera-variant', LABEL], childList: true, subtree: true });
};

const onStart = (event: Event): void => {
  const box = event.target as Served;
  if ((event as AnimationEvent).animationName === ANIMATION) serve(box, box.ownerDocument.readyState === 'loading');
};
/** After the page's own listeners, which may cancel the press. */
const onClick = (event: Event): void => {
  const box = event.defaultPrevented ? null : (event.target as Element).closest(CLOSE)?.closest<Served>(PLAIN);
  if (box?.[LISTENING]) closeAlert(box);
};

/** Listens in `root` (a document or a shadow root); asked again, what was added since. `alert.css` is yours to link in it. */
export const adopt = (root: Document | ShadowRoot): void => {
  const first = listenIn(root, LISTENING, ['animationstart'], onStart);
  /** One added since is news. */
  for (const box of root.querySelectorAll<Served>(PLAIN)) serve(box, first);
  if (!first) return;
  root.addEventListener('click', onClick);
  adoptRules(root, COMES);
  if (__DEV__) watchMarked(root, PLAIN, ['data-vera-alert', 'data-vera-variant', LABEL, WORD, 'lang', 'aria-label'], (box) => {
    if (box.closest('vera-alert') !== null) return;
    const said = `${wordFor(box)}|${box.querySelector(CLOSE)?.outerHTML}`;
    if (isNews(box, '_$veraAlertSaid$', said)) warn(PLAIN, box, wordFor(box), box.hasAttribute(LABEL));
  });
};

if (typeof document !== 'undefined') adopt(document);
