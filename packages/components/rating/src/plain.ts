/**
 * **The `./plain` entry: stars beside your own words, by `<span data-vera-rating data-vera-value="3.7">3.7 out of 5</span>`, with no element of ours and no core.**
 * The look is `rating.css`, which the page links. The script adds one part, the stars, out of a screen reader's way, and fills them by the value. Importing this serves the
 * document (its one side effect); `adopt(root)` a shadow root. One that is added later is heard by the start of an animation of nothing, a frame after it is in the page.
 */
import { adoptText, watchText, type PlainText } from '@verajs/components-utils';
import { warn } from './rating/checks.js';
import { tenths } from './rating/tenths.js';

const MARK = 'data-vera-rating';
const VALUE = 'data-vera-value';
const MAX = 'data-vera-max';
const STARS = 'data-vera-rating-stars';

const starsOf = (rating: Element): Element | null => rating.querySelector(`:scope > [${STARS}]`);

const write = (rating: HTMLElement): void => {
  const doc = rating.ownerDocument;
  const next = doc.createElement('span');
  next.setAttribute('data-vera-part', 'stars');
  next.setAttribute(STARS, '');
  next.setAttribute('aria-hidden', 'true');
  for (const fill of tenths(rating.getAttribute(VALUE), rating.getAttribute(MAX))) next.appendChild(doc.createElement('i')).setAttribute('data-fill', String(fill));
  const now = starsOf(rating);
  if (now === null) rating.append(next);
  else if (!now.isEqualNode(next)) now.replaceWith(next);
};

const TEXT: PlainText<HTMLElement> = { key: '_$veraRatingPlain$', heard: 'vera-rating-heard', selector: `[${MARK}][${VALUE}]`, tag: 'vera-rating', names: [MARK, VALUE, MAX], write, gone: (rating) => starsOf(rating)?.remove() };

/** Serves `root` (a document or a shadow root); asked again, what was added since. `rating.css` is yours to link in it. */
export const adopt = (root: Document | ShadowRoot): void => {
  if (!adoptText(root, TEXT) || !__DEV__) return;
  const look = (element: Element): void => warn(`[${MARK}]`, element, element.getAttribute(VALUE), VALUE);
  /** One with no value is served by nobody. A tag of another name carries the mark too, and says its own. */
  watchText(root, MARK, TEXT, look, (element) => element.localName.includes('-') || look(element));
};

if (typeof document !== 'undefined') adopt(document);
