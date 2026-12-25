/** **Development: what is wrong with an input**, the tag's or the page's own. Each code is named literally at its call. */
import { ariaShortcut, isNews, labelName, platformOf, shortcutPress, watchMarked } from '@verajs/components-utils';
import { diagnostic, quoted } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { BOX, INPUT, SHORTCUT } from './mark.js';

/** A border still computed on the input inside its box: a rule of the page won over the look there. Only where the box draws one itself, so the sheet is there. */
export const warnBorder = (subject: string, box: Element, input: Element): void => {
  const view = box.ownerDocument.defaultView;
  const width = (node: Element): number => parseFloat(view!.getComputedStyle(node).borderTopWidth) || 0;
  if (view !== null && width(box) > 0 && width(input) > 0) console.warn(diagnostic('input', subject, 'input-inner-border', __DEV__ && PROSE['input-inner-border']()));
};

const SUBJECT = '[data-vera-input]';
/** Types that show no placeholder, so nothing in the page says that they are empty. */
const NO_PLACEHOLDER = /^(date|datetime-local|month|time|week)$/;

const look = (element: Element): void => {
  /** The tag marks its input and its parts, and says what is wrong with them. */
  if (element.closest('vera-input') !== null || element.hasAttribute('data-vera-part')) return;
  if (element.localName !== 'input') {
    if (isNews(element, '_$veraInputSaid$', element.localName)) console.warn(diagnostic('input', SUBJECT, 'input-wrong-element', __DEV__ && PROSE['input-wrong-element'](element.localName)));
    return;
  }
  const input = element as HTMLInputElement;
  const box = input.closest(BOX);
  const part = (name: string): Element | null => box?.querySelector(`:scope > [data-vera-part="${name}"]`) ?? null;
  const reveal = part('reveal');
  const written = input.getAttribute(SHORTCUT);
  const apple = platformOf(input.ownerDocument.defaultView?.navigator ?? {}) === 'apple';
  const said = written === null ? null : ariaShortcut(written, apple);
  const wrong = [
    labelName(input) === '',
    /** Shown, it is text, and its button says so. */
    reveal !== null && reveal.getAttribute('aria-pressed') !== 'true' && input.type !== 'password',
    part('clear') !== null && !input.placeholder && !NO_PLACEHOLDER.test(input.type),
    [part('clear'), reveal].some((button) => button !== null && (!button.matches('button[type="button"]') || !(button.getAttribute('aria-label') ?? button.textContent)?.trim())),
    written !== null && (said === null || shortcutPress(said, apple, true) === null),
  ];
  if (!isNews(input, '_$veraInputSaid$', wrong.join())) return;
  if (wrong[0]) console.warn(diagnostic('input', SUBJECT, 'input-no-name', __DEV__ && PROSE['input-no-name']()));
  if (wrong[1]) console.warn(diagnostic('input', SUBJECT, 'input-reveal-not-password', __DEV__ && PROSE['input-reveal-not-password'](quoted(input.type))));
  if (wrong[2]) console.warn(diagnostic('input', SUBJECT, 'input-no-placeholder', __DEV__ && PROSE['input-no-placeholder']()));
  if (wrong[3]) console.warn(diagnostic('input', SUBJECT, 'input-bare-button', __DEV__ && PROSE['input-bare-button']()));
  if (wrong[4]) console.warn(diagnostic('input', SUBJECT, 'input-bad-shortcut', __DEV__ && PROSE['input-bad-shortcut'](quoted(written!))));
  if (box?.matches(':not([data-vera-look="none"])') && !input.matches('[data-vera-look="none"]')) warnBorder(SUBJECT, box, input);
};

export const watchInputs = (root: Document | ShadowRoot): void => watchMarked(root, `${INPUT},${SUBJECT}`, ['data-vera-input', SHORTCUT, 'type', 'placeholder', 'for', 'id', 'aria-label', 'aria-labelledby', 'title'], look);
