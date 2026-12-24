/**
 * **`<vera-dialog>`'s sheet**, adopted by the element into its root (`adoptOwnSheet`, menu's and tabs' way). Every rule
 * is keyed on our mark on the author's own `<dialog>` (`[data-vera-part="dialog"]` inside `[data-vera-dialog]`) and is
 * zero specificity, so a page's rule wins: in a document any in no layer, in a shadow root any with a weight.
 * `data-vera-look="none"` on the host drops the look and keeps the scroll lock and the placement.
 *
 * **Two sheets.** `LOCK` (the page's scroll lock) is adopted into the DOCUMENT: it styles the root element, which a sheet
 * in a shadow root cannot reach, so a dialog inside another component's shadow root still locks the page. `LOOK` is
 * adopted into the host's own root, beside the dialog it styles.
 *
 * **Placement** is the host's `placement` attribute, read by CSS alone: `end` and `start` dock the dialog to that inline
 * edge at full block size, `top` and `bottom` to the block start and end at full inline size (a drawer), each sliding in
 * from its own edge. Under 640 px a host's `placement-narrow` is its placement. **Scroll lock**: the
 * page does not scroll while a modal is open (`:has(dialog:modal)` on the root), keeps its scrollbar's room when it had a
 * scrollbar (the element marks the root `data-vera-scrolled` at open; a gutter on a page that never scrolled would move
 * it), and the dialog's own scrolling does not chain to it. **Entry** fades (or slides) in by `@starting-style` on
 * every engine; the **exit** runs where the engine can transition `display` and `overlay`, and is instant elsewhere
 * (Firefox). Reduced motion: no animation.
 */
import { BORDER, FG, RADIUS, SHADOW, SHOWN, SURFACE } from '@verajs/components-utils';
import { D, HANDLE, RULES as WORKS, sided } from './styles.structure.js';

export { GUTTER, LOCK, LOCK_SHEET, NARROW } from './styles.structure.js';

export const SHEET = '_$veraDialog$';
const look = (selector: string): string => `:where([data-vera-dialog]:not([data-vera-look="none"])) > ${selector}`;

/**
 * The slide of a drawer, for the hosts `on` selects: it is off its own edge while closed. `translate` is physical, so right to left each takes the other's.
 * Of the look, as its transition is: without one the drawer would jump off its edge at once, whatever a page fades.
 */
const slides = (on: (edge: string) => string): string => {
  const at = (edge: string, rest: string): string => `:where([data-vera-dialog]:not([data-vera-look="none"])${on(edge)}) > ${D}${rest}`;
  const off = (state: string): string =>
    `${at('bottom', state)}{translate:0 100%}${at('top', state)}{translate:0 -100%}${at('end', state)},${at('start', `${state}:dir(rtl)`)}{translate:100% 0}${at('start', `${state}:dir(ltr)`)},${at('end', `${state}:dir(rtl)`)}{translate:-100% 0}`;
  return `${off(':not([open])')}@starting-style{${off('[open]')}}`;
};

export const RULES =
  `${look(`${D} > :where([data-vera-part="handle"]${SHOWN})`)}{display:grid;place-items:center;block-size:24px;margin-block:-16px 8px}` +
  `${look(`${D}${HANDLE}::before`)}{content:"";inline-size:36px;block-size:4px;border-radius:2px;background:${BORDER}}` +
  `@media (forced-colors:active){${look(`${D}${HANDLE}::before`)}{background:CanvasText}}` +
  `${look(D)}{box-sizing:border-box;max-inline-size:min(32rem,calc(100vw - 32px));max-block-size:calc(100dvh - 32px);` +
  `padding:24px;border:1px solid ${BORDER};border-radius:calc(${RADIUS} + 4px);` +
  `background:${SURFACE};color:${FG};box-shadow:${SHADOW}}` +
  `${look(`${D}::backdrop`)}{background:var(--vera-dialog-backdrop,rgb(0 0 0/.45));backdrop-filter:blur(2px)}` +
  '@media (prefers-reduced-motion:no-preference){' +
  `${look(D)},${look(`${D}::backdrop`)}{transition:opacity 160ms ease,translate 160ms ease,display 160ms allow-discrete,overlay 160ms allow-discrete}` +
  `${look(`${D}:not([open])`)},${look(`${D}:not([open])::backdrop`)}{opacity:0}` +
  `@starting-style{${look(`${D}[open]`)},${look(`${D}[open]::backdrop`)}{opacity:0}}` +
  sided(slides) +
  '}' +
  /** Last, so that a rule that places wins over the look's. */
  WORKS;
