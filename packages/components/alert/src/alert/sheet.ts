/**
 * **<vera-alert>'s sheet, adopted by the element into the root it renders in** (`adoptOwnSheet`).
 *
 * - **Keyed on the mark the element writes** (`data-vera-alert`), never the tag, at zero specificity (`:where`), so any
 *   rule a page writes wins. `data-vera-look="none"` drops the look; the severity word stays, since it is content.
 * - **The severity word is the alt text of empty generated content**, as kbd says its symbols: never shown, never copied,
 *   and no node of ours in the author's markup, so nothing a framework renders or hydrates is disturbed. On the heading
 *   when there is one, so it is part of the heading's text and of the name the heading gives the box.
 * - **Color is never the only sign**: the edge is colored, the word is said, and the author's own text says what happened.
 */
import { ACCENT, BORDER, DANGER, FG, FG_MUTED, FOCUS, HOVER, RADIUS, SUCCESS, SURFACE, WARNING } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraAlertLook$';

const ON = '[data-vera-alert]:not([data-vera-look="none"])';
const CLOSE = '[data-vera-part="close"]';

export const LOOK =
  ':where([data-vera-alert-word])::before{content:"" / attr(data-vera-alert-word) " "}' +
  `:where(${ON}:not([hidden])){--_vera-alert-edge:${BORDER};display:block;position:relative;box-sizing:border-box;` +
  `padding:.75em 1em;border:1px solid ${BORDER};border-inline-start:4px solid var(--vera-alert-accent,var(--_vera-alert-edge));border-radius:${RADIUS};` +
  `background:${SURFACE};color:${FG};overflow-wrap:anywhere}` +
  `:where(${ON}[variant="info"]){--_vera-alert-edge:${ACCENT}}` +
  `:where(${ON}[variant="success"]){--_vera-alert-edge:${SUCCESS}}` +
  `:where(${ON}[variant="warning"]){--_vera-alert-edge:${WARNING}}` +
  `:where(${ON}[variant="danger"]){--_vera-alert-edge:${DANGER}}` +
  `:where(${ON}:has(>${CLOSE})){padding-inline-end:3em}` +
  `:where(${ON})>:where(h1,h2,h3,h4,h5,h6){margin:0;font-size:1em;line-height:inherit}` +
  `:where(${ON})>:where(p,ul,ol){margin-block:.25em 0}` +
  `:where(${ON})>:where(p):where(:first-child){margin-block-start:0}` +
  `:where(${ON})>:where(${CLOSE}){position:absolute;inset-block-start:.5em;inset-inline-end:.5em;box-sizing:border-box;` +
  `min-inline-size:24px;min-block-size:24px;padding:.25em .5em;border:0;border-radius:${RADIUS};background:none;` +
  `color:${FG_MUTED};font:inherit;line-height:1;cursor:pointer}` +
  `:where(${ON})>:where(${CLOSE}:hover){background:${HOVER}}` +
  `:where(${ON})>:where(${CLOSE}:focus-visible){outline:2px solid ${FOCUS};outline-offset:1px}` +
  `@media (forced-colors:active){:where(${ON}){border-color:CanvasText}}`;
