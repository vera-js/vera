/**
 * **What `confirm()` adds to the dialog's look**: its text's spacing and its two buttons, which no author wrote and so nobody else
 * styles. Keyed on the element's mark from `confirm()` and on its parts, at zero specificity, so a page's rule wins: in a document any in no layer, in a
 * shadow root any with a weight. The dangerous button's text is the page's background on `--vera-danger`, the pair that token is chosen for.
 */
import { ACCENT, ACCENT_FG, BG, BORDER_CONTROL, DANGER, FG, FOCUS, RADIUS, SURFACE } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const CONFIRM_SHEET = '_$veraDialogConfirm$';

const within = (selector: string, mark = ''): string => `:where([data-vera-confirm${mark}]>dialog ${selector})`;

export const CONFIRM_LOOK =
  `${within('h2')}{margin:0;font-size:1.25em}` +
  /** A line break in the text is one on the screen, as in the browser's own. */
  `${within('p')}{margin:8px 0 0;white-space:pre-line}` +
  `${within('div')}{margin-block-start:24px;text-align:end}` +
  `${within('button')}{margin:0;margin-inline-start:8px;padding:.5em 1em;border:1px solid ${BORDER_CONTROL};border-radius:${RADIUS};background:${SURFACE};color:${FG};font:inherit;cursor:pointer}` +
  `${within('[data-vera-part="confirm"]')}{border-color:transparent;background:${ACCENT};color:${ACCENT_FG}}` +
  `${within('[data-vera-part="confirm"]', '="danger"')}{background:${DANGER};color:${BG}}` +
  `${within('[aria-disabled="true"]')}{opacity:.55;cursor:not-allowed}` +
  `${within('button:focus-visible')}{outline:2px solid ${FOCUS};outline-offset:2px}`;
