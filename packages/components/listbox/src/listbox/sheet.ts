/**
 * **<vera-listbox>'s look**, adopted into the host's own root, keyed on the element's own marks (never the tag, so
 * `defineAs` looks the same) and `:where()`, so a page's rule wins: in a document any in no layer, in a shadow root any with a weight.
 * `data-vera-look="none"` on the host drops it.
 *
 * **The chosen and the disabled state follow the control itself** (`:has(:checked)`, `:has(:disabled)`), so a value a
 * script wrote is shown at once; a row with no control follows its `aria-selected`. Chosen is told by a check mark, not by
 * color alone. The mark is a shape (the text color clipped), as tree's chevron is, since generated text is slow to draw.
 */
import { ACCENT, BORDER, BORDER_CONTROL, FG, FG_MUTED, FOCUS, HOVER, RADIUS, SURFACE } from '@verajs/components-utils';

export const SHEET = '_$veraListboxLook$';

const HOST = ':where([data-vera-listbox]:not([data-vera-look="none"]))';
const on = (selector: string): string => `${HOST} :where(${selector})`;
const LIST = '[role="listbox"][data-vera-part="list"]';
const row = (state = '', within = ''): string => on(`${LIST} [role="option"]${state}${within}`);
const part = (name: string): string => on(`${LIST} [data-vera-part="${name}"]`);

const CHOSEN = ':is(:has(:checked),[aria-selected="true"]:not(:has(input)))';
const OFF = ':is([aria-disabled="true"],:has(:disabled))';

export const LOOK =
  `${HOST}{display:block}` +
  `${on(LIST)}{box-sizing:border-box;max-block-size:20em;overflow:auto;margin:0;padding:4px;list-style:none;border:1px solid ${BORDER_CONTROL};border-radius:${RADIUS};background:${SURFACE};color:${FG}}` +
  `:where([data-vera-listbox][layout="grid"]:not([data-vera-look="none"])) :where(${LIST}){display:grid;grid-template-columns:repeat(auto-fill,minmax(8em,1fr));align-content:start;gap:4px}` +
  /** A group or a line between options is a line of the grid by itself. */
  `:where([data-vera-listbox][layout="grid"]:not([data-vera-look="none"])) :where(${LIST}>:not([role="option"])){grid-column:1/-1}` +
  `${on(`${LIST} :is(ul,ol)[role="group"]`)}{margin:0;padding:0;list-style:none}` +
  `:where([data-vera-listbox][layout="grid"]:not([data-vera-look="none"])) :where(${LIST} :is(ul,ol)[role="group"]){display:grid;grid-template-columns:repeat(auto-fill,minmax(8em,1fr));gap:4px}` +
  `${row()}{display:block;position:relative;box-sizing:border-box;min-block-size:24px;padding-block:4px;padding-inline:2em .5em;border-radius:calc(${RADIUS} - 4px);cursor:default;user-select:none;-webkit-user-select:none;touch-action:manipulation}` +
  `${row('', ' label')}{display:block}` +
  `${row(`:hover:not(${OFF})`)}{background:${HOVER}}` +
  `${row(CHOSEN)}::before{content:"";position:absolute;inset-block-start:calc(4px + .3em);inset-inline-start:.5em;inline-size:1em;block-size:1em;background:${ACCENT};clip-path:polygon(14% 48%,0 62%,38% 100%,100% 24%,86% 10%,38% 72%)}` +
  `${row(OFF)}{opacity:.5}` +
  `${row(':focus-visible')}{outline:2px solid ${FOCUS};outline-offset:-2px}` +
  `${part('group-label')}{display:block;margin:0;padding:8px .5em 4px;color:${FG_MUTED};font-size:.85em;font-weight:600}` +
  `${part('description')}{display:block;color:${FG_MUTED};font-size:.85em}` +
  `${part('separator')}{display:block;block-size:0;margin:4px 0;padding:0;border:0;border-block-start:1px solid ${BORDER}}` +
  '@media (forced-colors:active){' +
  `${row(CHOSEN)}::before{forced-color-adjust:none;background:CanvasText}` +
  `${row(OFF)}{opacity:1;color:GrayText}` +
  `${row(`${OFF}${CHOSEN}`)}::before{background:GrayText}` +
  `${row(':focus-visible')}{outline-color:Highlight}}` +
  /** From here on, what holds with the look off too. */
  /** A display of the look would win over the engine's own rule for `hidden`. The controls are hidden by it too. */
  ':where([data-vera-listbox][hidden]:not([hidden="until-found"]),[data-vera-listbox] [hidden]:not([hidden="until-found"])){display:none}';

/** Out of the layer in a document, by its `!important` (`adoptOwnSheet`). */
export const IMPORTANT =
  /** The one rule a page cannot win by accident: `input{display:block}` would put a control back inside an option. */
  ':where([data-vera-listbox] [role="option"]) :where(input[hidden]){display:none!important}';
