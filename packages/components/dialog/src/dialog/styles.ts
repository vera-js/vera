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

export const SHEET = '_$veraDialog$';
/** The document's sheet: the scroll lock. */
export const LOCK_SHEET = '_$veraDialogLock$';

const DIALOG = ':where([data-vera-dialog]) > :where(dialog[data-vera-part="dialog"])';
const look = (selector: string): string => `:where([data-vera-dialog]:not([data-vera-look="none"])) > ${selector}`;
const D = ':where(dialog[data-vera-part="dialog"])';

/** The dialog's own child, so a handle inside another component there is left alone. */
const HANDLE = ' > :where([data-vera-part="handle"])';

/**
 * `:has` crosses no shadow boundary, so the lock keys on the root's own mark, set while a dialog is open. Behavior, not look: `!important`, and so in no
 * layer, because many pages have `html{overflow-y:scroll}`, which would undo it.
 */
export const LOCK = ':root[data-vera-locked]{overflow:hidden!important}';
/** The scrollbar's room, in the layer. */
export const GUTTER = ':root[data-vera-locked][data-vera-scrolled]{scrollbar-gutter:stable}';

/** Where `placement-narrow` is the placement. A media query reads no custom property, so the width is fixed. */
export const NARROW = '(width<640px)';

/** Every rule of the four placements, for the hosts `on` selects: the sheet has them twice, once on each side of `NARROW`. */
const placed = (on: (edge: string) => string): string => {
  const at = (edge: string, rest = ''): string => `:where([data-vera-dialog]${on(edge)}) > ${D}${rest}`;
  /** A drawer is off its own edge: `translate` is physical, so right to left each takes the other's. */
  const slide = (state: string): string =>
    `${at('bottom', state)}{translate:0 100%}${at('top', state)}{translate:0 -100%}${at('end', state)},${at('start', `${state}:dir(rtl)`)}{translate:100% 0}${at('start', `${state}:dir(ltr)`)},${at('end', `${state}:dir(rtl)`)}{translate:-100% 0}`;
  return (
    `${at('end')},${at('start')}{margin-block:0;max-block-size:none;block-size:100dvh;border-radius:0}` +
    `${at('end')}{margin-inline:auto 0}` +
    `${at('start')}{margin-inline:0 auto}` +
    `${at('bottom')},${at('top')}{margin-inline:0;max-inline-size:none;inline-size:100%}` +
    `${at('bottom')}{margin-block:auto 0;border-end-start-radius:0;border-end-end-radius:0}` +
    `${at('top')}{margin-block:0 auto;border-start-start-radius:0;border-start-end-radius:0}` +
    `@media (prefers-reduced-motion:no-preference){${slide(':not([open])')}@starting-style{${slide('[open]')}}}`
  );
};

export const LOOK =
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
  '}' +
  /** From here on, what holds with the look off too. */
  /** `margin:auto` is the engine's own for a dialog, and centers it: a page's reset (`*{margin:0}`) takes that away. */
  `${DIALOG}{overscroll-behavior:contain;margin:auto}` +
  /** The place `:modal` has from the engine. With no top layer it needs a z-index, which a page's own rule can change. */
  `:where([data-vera-dialog][nonmodal]) > ${D}{position:fixed;inset:0;z-index:50}` +
  `${DIALOG}${HANDLE}{touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab}` +
  `@media (width>=640px){${placed((edge) => `[placement="${edge}"]`)}}` +
  `@media ${NARROW}{${placed((edge) => `:is([placement-narrow="${edge}"],[placement="${edge}"]:not([placement-narrow]))`)}}`;
