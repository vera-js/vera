/**
 * **Development: each marked button is looked at once it is in the page, and again as its marks or its words change**: its accessible name, and a word of the
 * look that is none of its own. A page that is built has none of this, and no observer.
 */
import { isNews, watchMarked } from '@verajs/components-utils';
import { diagnostic, quoted, warnOnce } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { APPEARANCES, nameWarnings, SCALES, SHAPES, VARIANTS } from './decide.js';
import { WAITS } from './mark.js';
import { readName } from './name.js';

const SUBJECT = '[data-vera-button]';
const WORDS: Record<string, readonly string[]> = {
  'data-vera-button': ['', ...SCALES],
  'data-vera-variant': VARIANTS,
  'data-vera-appearance': APPEARANCES,
  'data-vera-shape': SHAPES,
};

/** The name's own warnings, for `subject`: the element's too. */
export const warnName = (control: Element, subject: string): void => {
  const reading = readName(control);
  for (const code of nameWarnings(reading))
    if (code === 'button-no-name') console.warn(diagnostic('button', subject, 'button-no-name', __DEV__ && PROSE['button-no-name']()));
    else if (code === 'button-empty-name') console.warn(diagnostic('button', subject, 'button-empty-name', __DEV__ && PROSE['button-empty-name']()));
    else if (code === 'button-name-mismatch')
      console.warn(diagnostic('button', subject, 'button-name-mismatch', __DEV__ && PROSE['button-name-mismatch'](quoted(reading.name), quoted(reading.visible))));
    else code satisfies never;
};

/** The marks that say on the button itself what the tag's attributes say. */
const MARKS = [['scale', 'data-vera-button'], ['variant', 'data-vera-variant'], ['appearance', 'data-vera-appearance'], ['shape', 'data-vera-shape'], ['data-vera-look', 'data-vera-look'], ['pending-label', 'data-vera-wait'], ['done-label', 'data-vera-done'], ['pending-mark', 'data-vera-wait-mark']] as const;

/** The start tag to write in place of `host` and its `control`. Its words are the page's own, so they are quoted. */
export const plainMarkup = (host: Element, control: Element): string => {
  const marks = MARKS.flatMap(([name, mark]) => {
    const value = host.getAttribute(name);
    if (mark === 'data-vera-button') return value === null ? [mark] : [`${mark}=${quoted(value)}`];
    if (value === null) return mark === 'data-vera-wait' && host.hasAttribute('pending') ? [mark] : [];
    /** The words of a wait are the wait itself: at rest there is none to write. */
    return mark === 'data-vera-wait' && !host.hasAttribute('pending') ? [] : [`${mark}=${quoted(value)}`];
  });
  return `<${control.localName} ${marks.join(' ')}>`;
};

/** On a button: the name it was last looked at with. */
const SAID = '_$veraButtonSaid$';

/** A second into a wait, when a `<link>` in a shadow root has come too. An engine with no animations (jsdom) is not asked. */
const DRAWN_BY = 1000;
const drawn = (button: Element): void => {
  const win = button.ownerDocument.defaultView;
  if (win === null || typeof button.getAnimations !== 'function' || !button.isConnected || !button.matches(WAITS)) return;
  if (win.getComputedStyle(button, '::after').animationName === 'none') warnOnce('button', SUBJECT, 'button-no-css', __DEV__ && PROSE['button-no-css'](), button.getRootNode());
};

const look = (button: Element): void => {
  /** The tag serves its own, and says so of them. */
  if (!button.isConnected || button.closest('[data-vera-button-host]') !== null) return;
  for (const [name, words] of Object.entries(WORDS)) {
    const value = button.getAttribute(name);
    if (value === null || words.includes(value)) continue;
    warnOnce('button', SUBJECT, 'button-unknown-word', __DEV__ && PROSE['button-unknown-word'](name, quoted(value), words.filter((word) => word !== '').join(', ')), `${name} ${value}`);
  }
  if (button.matches(WAITS)) button.ownerDocument.defaultView?.setTimeout(drawn, DRAWN_BY, button);
  const { name, visible, explicit } = readName(button);
  if (isNews(button, SAID, JSON.stringify([name, explicit ? visible : '']))) warnName(button, SUBJECT);
};

export const watchMarks = (root: Document | ShadowRoot): void => watchMarked(root, SUBJECT, [...Object.keys(WORDS), 'data-vera-wait', 'aria-label', 'aria-labelledby', 'title'], look);
