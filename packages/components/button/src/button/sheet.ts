/**
 * **<vera-button>'s look, one rule set**, adopted by the element into the root it renders in (`adoptOwnSheet`), so a
 * button looks right whether or not the app wired `@verajs/styles`.
 *
 * - **Keyed on marks the element writes, never the tag**, so `defineAs('my-button')` looks the same: the host carries
 *   `data-vera-button-host`, and the author's own `<button>` or `<a>` carries `data-vera-button` (valued with the
 *   scale), `data-vera-variant` and `data-vera-appearance`. No rule reaches a control through its parent: every rule's
 *   subject is the control itself, by its own attributes.
 * - **Zero specificity** (`:where`), so a page's rule wins: in a document any in no layer, in a shadow root any with a weight, a utility class included.
 * - **The host is `display: contents`**, so the control is the box: a grid cell, `width: 100%` and a flex gap apply to
 *   the button itself. The rule skips `[hidden]`: an author-origin `display` beats the UA's `[hidden]{display:none}` at
 *   any specificity, so without it a hidden button stayed on the page.
 * - **`data-vera-look="none"`** on the host (mirrored onto the control) or on the control drops the look. The pending
 *   state is function, not look, so its mark and its hidden label stay; `pending-mark="none"` drops those two, with the look or without.
 * - **Variant is intent** (`neutral`, `brand`, `danger`), **appearance is fill** (`filled`, `outlined`, `plain`), both
 *   through tokens with fallbacks; **shape** (`square`, `circle`) is for a control with only an icon; **scale** (`sm`, `md`, `lg`) sets the font size in em, and no scale leaves the
 *   page's own. Every box is at least 24 × 24 CSS px (WCAG 2.5.8).
 * - **Forced colors** keep a visible boundary and focus ring in system colors; **reduced motion** turns the pending
 *   mark's spin into a slow pulse, never nothing.
 */

import { ACCENT, ACCENT_FG, DANGER, FG, FOCUS, RADIUS, SURFACE } from '@verajs/components-utils';

/** The root's key for the button's rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraButtonLook$';

/** The control, unless it or its host opted out of the look. */
const LOOK_ON = '[data-vera-button]:not([data-vera-look="none"])';
const on = (more = ''): string => `:where(${LOOK_ON}${more})`;

/**
 * Each corner is read from a private property a button group sets. Its rules and these weigh the same, zero, so on a
 * shared property the sheet adopted later would win, and either can be.
 */
const corners = ['start-start', 'start-end', 'end-start', 'end-end'].map((at) => `border-${at}-radius:var(--_vera-group-${at},${RADIUS});`).join('');

export const LOOK =
  /** The box: intent and fill resolve to three private properties the appearance rules read. */
  `${on(':not([hidden])')}{display:inline-flex;align-items:center;justify-content:center;gap:.5em;box-sizing:border-box;` +
  'min-inline-size:max(24px,2.25em);min-block-size:max(24px,2.25em);margin:0;margin-block-start:var(--_vera-group-above,0);margin-inline-start:var(--_vera-group-before,0);padding:0 .875em;position:relative;' +
  `border:1px solid transparent;${corners}font:inherit;` +
  'font-weight:500;line-height:1.2;' +
  'text-decoration:none;white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent;' +
  `--_vera-button-intent:${FG};--_vera-button-on:${SURFACE}}` +
  `${on('[data-vera-variant="brand"]')}{--_vera-button-intent:${ACCENT};--_vera-button-on:${ACCENT_FG}}` +
  `${on('[data-vera-variant="danger"]')}{--_vera-button-intent:${DANGER};--_vera-button-on:${ACCENT_FG}}` +
  /** Outlined is the default fill: a quiet control until the author asks for weight. */
  `${on()}{background:transparent;color:var(--_vera-button-intent);border-color:color-mix(in srgb,var(--_vera-button-intent) 35%,transparent)}` +
  `${on('[data-vera-appearance="filled"]')}{background:var(--_vera-button-intent);color:var(--_vera-button-on);border-color:var(--_vera-button-intent);-webkit-print-color-adjust:exact;print-color-adjust:exact}` +
  `${on('[data-vera-appearance="plain"]')}{border-color:transparent}` +
  `${on(':hover:not([aria-disabled="true"],:disabled)')}{background:color-mix(in srgb,var(--_vera-button-intent) 10%,transparent)}` +
  `${on('[data-vera-appearance="filled"]:hover:not([aria-disabled="true"],:disabled)')}{background:color-mix(in srgb,var(--_vera-button-intent) 90%,transparent)}` +
  `${on(':focus-visible')}{outline:2px solid ${FOCUS};outline-offset:2px}` +
  `${on(':disabled')},${on('[aria-disabled="true"]:not([data-vera-pending])')}{opacity:.55;cursor:not-allowed}` +
  `${on('[data-vera-pending]')}{cursor:progress}` +
  `${on('[data-vera-button="sm"]')}{font-size:.875em}` +
  `${on('[data-vera-button="md"]')}{font-size:1em}` +
  `${on('[data-vera-button="lg"]')}{font-size:1.125em}` +
  /** An icon-only control: both sides the same definite size, which no flex or grid parent stretches (`aspect-ratio` it would). */
  `${on('[data-vera-shape]')}{inline-size:max(24px,2.25em);block-size:max(24px,2.25em);padding:0}` +
  `${on('[data-vera-shape="circle"]')}{border-radius:50%}` +
  `@media (forced-colors:active){${on()}{border-color:ButtonText}}` +
  /* From here on, what holds with the look off too. */
  ':where([data-vera-button-host]:not([hidden])){display:contents}' +
  /** Pending: the mark is placed by the control, with no look too. The label stays in place (never swapped for a word a translator never sees), unseen, under the mark. Not `visibility: hidden`, which would take a label in an element of its own out of the name. */
  ':where([data-vera-button][data-vera-pending=""]){position:relative;-webkit-text-fill-color:transparent}' +
  ':where([data-vera-button][data-vera-pending=""]) > :where(:not([data-vera-part="pending"])){opacity:0}' +
  ':where([data-vera-part="pending"][data-vera-button-mark]:not([hidden])){position:absolute;inset:0;margin:auto;' +
  'inline-size:1em;block-size:1em;box-sizing:border-box;border:.125em solid color-mix(in srgb,currentColor 25%,transparent);' +
  'border-block-start-color:currentColor;border-radius:50%;animation:vera-button-turn .8s linear infinite}' +
  '@keyframes vera-button-turn{to{transform:rotate(1turn)}}' +
  '@keyframes vera-button-pulse{50%{opacity:.35}}' +
  '@media (prefers-reduced-motion:reduce){:where([data-vera-part="pending"][data-vera-button-mark]){animation:vera-button-pulse 2s ease-in-out infinite}}' +
  '@media (forced-colors:active){:where([data-vera-part="pending"][data-vera-button-mark]){forced-color-adjust:none;border-color:Canvas;border-block-start-color:CanvasText}}';
