/**
 * **<vera-notification-center>'s two rule sets**, adopted into the host's own root, keyed on the element's own marks
 * (never the tag, so `defineAs` looks the same, and never a bare part name, which another component may use) and at zero
 * specificity, so a page's rule wins: in a document any in no layer, in a shadow root any with a weight.
 *
 * - **Kept under `data-vera-look="none"`**: the popover is under its button, ending where it ends, flipping where it does
 *   not fit and scrolling within itself.
 * - **The look**, dropped by it.
 *
 * Unread is not told by color alone: a bar at the row's start, bold links, and the word a reader hears.
 */
import { ACCENT, ACCENT_FG, BORDER, BORDER_CONTROL, FG, FG_MUTED, FOCUS, HOVER, lookedUnder, RADIUS, SHADOW, SURFACE } from '@verajs/components-utils';
import { RULES as WORKS } from './sheet.structure.js';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraNotificationCenterLook$';

const LOOKED = lookedUnder('[data-vera-notification-center-host]');
/** A part of ours, with what must be true of it, and then what is inside it. */
const part = (name: string, more = '', inside = ''): string => `:where([data-vera-notification-center="${name}"]${LOOKED}${more}${inside})`;
const button = (more = ''): string => `${part('read', more)},${part('read-all', more)}`;
const UNREAD = '[data-unread]:not([data-unread="false"])';

export const RULES =
  `${part('popup', '[popover]')}{inline-size:24em;padding:8px;border:1px solid ${BORDER};border-radius:${RADIUS};background:${SURFACE};color:${FG};box-shadow:${SHADOW};font:inherit}` +
  `${part('popup', ':focus-visible')}{outline:2px solid ${FOCUS};outline-offset:-2px}` +
  `${part('list')}{margin:0;padding:0}` +
  /** One with no row in it has no mark yet: without this the popup moved as the first came. A line break in it is no row. A rule of its own, for an engine without `:has()`. */
  `${part('popup', '', '>:is(ul,ol):not(:has(>*))')}{margin:0;padding:0}` +
  /** An empty string and not "none", after which Safari may no longer say that it is a list. */
  `${part('row')}{list-style-type:"";padding:8px 12px;border-inline-start:3px solid transparent;overflow-wrap:anywhere}` +
  `${part('row', ':nth-last-child(n+2 of :not([hidden]))')}{border-block-end:1px solid ${BORDER}}` +
  `${part('row', UNREAD)}{border-inline-start-color:${ACCENT}}` +
  `${part('row', UNREAD, ' a[href]')}{font-weight:700}` +
  `${part('row', '', ' time')}{color:${FG_MUTED}}` +
  `${part('empty')}{padding:24px 12px;margin:0;text-align:center;color:${FG_MUTED}}` +
  `${button()}{box-sizing:border-box;min-block-size:24px;margin:0;padding:2px 8px;border:1px solid ${BORDER_CONTROL};border-radius:${RADIUS};background:${SURFACE};color:${FG};font:inherit;cursor:pointer}` +
  `${button(':enabled:hover')}{background:${HOVER}}` +
  `${button(':focus-visible')}{outline:2px solid ${FOCUS};outline-offset:2px}` +
  `${part('read-all', '[aria-disabled="true"]')}{opacity:.5;cursor:default}` +
  `${part('count', ':not(:empty)')}{display:inline-block;box-sizing:border-box;min-inline-size:1.5em;padding:0 .4em;border-radius:999px;background:${ACCENT};color:${ACCENT_FG};font-size:.85em;line-height:1.5;text-align:center;font-variant-numeric:tabular-nums}` +
  '@media (prefers-reduced-motion:no-preference){' +
  `${part('popup', '[popover]')}{transition:opacity 120ms ease}` +
  `@starting-style{${part('popup', ':popover-open')}{opacity:0}}}` +
  '@media (forced-colors:active){' +
  `${part('popup', '[popover]')}{border-color:CanvasText}` +
  `${part('row')}{border-inline-start-color:Canvas}` +
  `${part('row', UNREAD)}{border-inline-start-color:Highlight}` +
  `${part('read-all', '[aria-disabled="true"]')}{opacity:1;color:GrayText;border-color:GrayText}` +
  `${part('popup', ':focus-visible')},${button(':focus-visible')}{outline-color:CanvasText}` +
  `${part('count', ':not(:empty)')}{forced-color-adjust:none;background:Highlight;color:HighlightText}}` +
  /** Last: what holds with the look off too, so that a rule that hides wins over a display of the look. */
  WORKS;
