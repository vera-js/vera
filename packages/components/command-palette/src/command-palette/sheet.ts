/**
 * **<vera-command-palette>'s two rule sets**, adopted into the host's own root, keyed on the element's own marks (never the
 * tag, so `defineAs` looks the same) and at zero specificity, so a page's rule wins: in a document any in no layer, in a shadow root any with a weight.
 *
 * - **Kept under `data-vera-look="none"`**: the list scrolls inside itself, so the text field stays where it is.
 * - **The look**, dropped by it. The dialog has it only where it is the element's own child: one around the element is the
 *   page's, or `<vera-dialog>`'s.
 *
 * The active command is told by its fill and by an edge at its start, and in forced colors, which drop fills, by the system's
 * own pair.
 */
import { ACCENT, BORDER, FG, FG_MUTED, FOCUS, HOVER, lookedUnder, RADIUS, SHADOW, SURFACE } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraCommandPaletteLook$';

const LOOKED = lookedUnder('[data-vera-command-palette-host]');
const part = (name: string, more = ''): string => `:where([data-vera-command-palette="${name}"]${LOOKED}${more})`;
const HIDDEN = '[hidden]:not([hidden="until-found"])';

export const LOOK =
  /** With the look off too, and before the look, which has its own margin above. The engine's own for a dialog, and what centers it: a page's reset takes that away. */
  ':where([data-vera-command-palette="dialog"]){margin:auto}' +
  `${part('dialog')}{box-sizing:border-box;inline-size:min(40rem,calc(100vw - 32px));margin-block-start:min(15vh,8rem);padding:0;border:1px solid ${BORDER};border-radius:calc(${RADIUS} + 4px);background:${SURFACE};color:${FG};box-shadow:${SHADOW}}` +
  `${part('dialog')}::backdrop{background:var(--vera-command-palette-backdrop,rgb(0 0 0/.45))}` +
  `${part('input')}{box-sizing:border-box;inline-size:100%;margin:0;padding:14px 16px;border:0;border-block-end:1px solid ${BORDER};background:transparent;color:inherit;font:inherit;font-size:max(1.1em,16px)}` +
  `${part('input', ':focus-visible')}{outline:2px solid ${FOCUS};outline-offset:-2px}` +
  `${part('list')},${part('group')}{margin:0;padding:0;list-style:none}` +
  `${part('list')}{padding:8px}` +
  `${part('group-label')}{display:block;margin:0;padding:8px;color:${FG_MUTED};font-size:.85em;font-weight:600}` +
  /** The margin keeps a group's name in view over its first command. */
  `${part('option')}{box-sizing:border-box;display:flex;align-items:center;gap:8px;inline-size:100%;min-block-size:32px;margin:0;padding:6px 8px;border:0;border-inline-start:3px solid transparent;border-radius:calc(${RADIUS} - 4px);background:transparent;color:inherit;font:inherit;text-align:start;text-decoration:none;cursor:pointer;overflow-wrap:anywhere;scroll-margin-block:2.5em 8px}` +
  `${part('option')} :where(kbd){margin-inline-start:auto;color:${FG_MUTED};font-size:.85em}` +
  `${part('option')} :where(kbd ~ kbd){margin-inline-start:0}` +
  `${part('option', ':hover')}{background:${HOVER}}` +
  `${part('option', '[aria-selected="true"]')}{background:${HOVER};border-inline-start-color:${ACCENT}}` +
  `${part('option', ':is(:disabled,[aria-disabled="true"])')}{color:${FG_MUTED};text-decoration:line-through;cursor:default}` +
  `${part('empty')}{margin:0;padding:16px;color:${FG_MUTED}}` +
  '@media (prefers-reduced-motion:no-preference){' +
  `${part('dialog')}{transition:opacity 120ms ease}` +
  `@starting-style{${part('dialog', '[open]')}{opacity:0}}}` +
  '@media (forced-colors:active){' +
  `${part('dialog')}{border-color:CanvasText}` +
  `${part('input', ':focus-visible')}{outline-color:CanvasText}` +
  `${part('option')}{border-inline-start-color:Canvas}` +
  `${part('option', ':is(:disabled,[aria-disabled="true"])')}{color:GrayText}` +
  `${part('option', '[aria-selected="true"]')}{forced-color-adjust:none;background:Highlight;color:HighlightText;border-inline-start-color:Highlight}` +
  /** The row's color, not the muted one: it is drawn on the system's highlight. */
  `${part('option', '[aria-selected="true"]')} :where(kbd){color:HighlightText}}` +
  /** From here on, what holds with the look off too. */
  ':where([data-vera-command-palette="list"]){box-sizing:border-box;max-block-size:min(24em,60vh);overflow:auto;overscroll-behavior:contain}' +
  /**
   * A column, ordered or not: rows in an order of the element's take it from `order`, which only a flex or grid box reads, and one
   * layout either way, since margins that collapse in block flow add up in flex. A page's own flex or grid wins and reads it too.
   */
  ':where([data-vera-command-palette="list"],[data-vera-command-palette="group"]){display:flex;flex-direction:column}' +
  /** A display of the look would win over the engine's own rule for `hidden`. */
  `:where([data-vera-command-palette-host]${HIDDEN},[data-vera-command-palette]${HIDDEN}){display:none}`;
