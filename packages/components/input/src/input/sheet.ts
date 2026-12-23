/**
 * **<vera-input>'s look, one rule set**, adopted by the element into the root it renders in (`adoptOwnSheet`), so the
 * clear and reveal buttons are seen whether or not the app wired `@verajs/styles` (without it they would be empty
 * buttons, named but invisible).
 *
 * - **Keyed on our own part attributes, never the tag**, so `defineAs('my-input')` looks the same: the part's name
 *   AND `data-vera-input`, the mark every part this element writes carries. Part names are one vocabulary shared by
 *   every component, so a rule on the name alone styled any component's `clear` (a browser row, red on all three).
 * - **Zero specificity** (`:where`), so any rule a page writes wins (a utility class on a part included).
 * - **`data-vera-look="none"`** on the host or on a part drops the look; the parts stay.
 * - **`[hidden]` is never overridden**: an author `display` beats the UA's `[hidden]{display:none}` at any
 *   specificity, so every rule that sets `display` skips a hidden part.
 * - The buttons' glyphs are generated content with empty alt text (`/ ""`): each button is named by its `aria-label`,
 *   and copying never picks a glyph up.
 * - **The box is the host** (its mark `data-vera-input-host`): a hairline border, the shared radius, surface and text
 *   tokens, 2.25em tall, with the input borderless inside and the parts beside it, so the clear and reveal buttons sit
 *   inside the box. 36px at a 16px page: the survey's default control height (shadcn/ui, Mantine).
 * - **Scale** sets the box's font size: `md` the page's (1em), `sm` and `lg` around it, so the three are ordered whatever
 *   the page's size; the input inherits it (an `<input>` does not inherit a font by itself, so the box's rule gives it
 *   `font: inherit`), and the buttons and marks are sized in `em`, so all of it moves together.
 * - **One reveal glyph:** Edge's own (`::-ms-reveal`) is hidden beside ours.
 * - **One clear glyph:** while our clear button sits beside a search input, the engine's own cancel button is hidden
 *   (Chromium and WebKit draw one). All three engines keep the rule, Firefox 159 included (measured); it is a rule of
 *   its own, so an engine that ever drops the pseudo-element loses only that rule.
 * - **Reduced motion** keeps "busy" visible (a slow pulse, never nothing); **forced colors** keep the loading mark's
 *   two system colors, so it is still seen to move.
 */

import { BORDER_CONTROL, DANGER, FG, FG_MUTED, FOCUS, RADIUS, SURFACE } from '@verajs/components-utils';
import { box, inner, part } from './selectors.js';

/** The root's key for the input's rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraInputLook$';

/**
 * The served input, found by our mark (valued with the host's scale), unless it or anything around it opted out of the
 * look. A descendant test, not a child one: the input may sit in a wrapper inside the host.
 */
const served = (value: string, more = ''): string =>
  `:where(input[data-vera-input${value}]:not([data-vera-look="none"],[data-vera-look="none"] *)${more})`;

/** The box while the input in it matches `state` (`:focus-visible`, `:disabled`, …): the box holds only the served input. */
const boxWhen = (state: string): string => box(`:has(${state})`);

const BUTTON =
  'display:inline-grid;place-items:center;box-sizing:border-box;inline-size:1.5em;block-size:1.5em;margin:0;padding:0;' +
  `border:0;border-radius:calc(${RADIUS} * .5);background:transparent;color:inherit;font:inherit;line-height:1;cursor:pointer`;

/**
 * The box's rules. Its font size is the scale (`md` the page's, `sm` and `lg` around it), and the input inherits it, so
 * the text, the box and the parts (sized in `em`) move together. The ring is the shared focus ring on the box while
 * focus is anywhere in it (`:focus-within`: the input, and the clear and reveal buttons too, chosen: the focus is in the
 * control), and the input's own outline goes. Not `:has(input:focus-visible)`: the box's focus and outline rules asked
 * through `:has()` cost creation 5-14% over the look-less input (headed Chromium, 200 inputs, four runs), and with
 * `:focus-within` the look reads within noise of it (+0.3%, -2.5%). The two state rules below keep `:has()`: they
 * measured within noise.
 * The border turns `--vera-danger` on a control marked `aria-invalid="true"` or one the user has left invalid
 * (`:user-invalid`, which matches only once the user has committed a change); one rule, the two inside `:is()`, which
 * forgives a selector it does not know (`:has()` does not), so an engine without `:user-invalid` keeps the other. Inside `<vera-field>` the field marks the control
 * `aria-invalid` while it shows an error, so this rule is the one owner of the box's edge.
 *
 * **The box's height is its own** (`min-block-size: 2.25em`): the inner input has no block padding and stretches to the box's
 * content height, centering its text as an input does. With `padding: .5em 0` the input's line height set the height
 * instead, and Firefox on macOS, whose `normal` line height is taller, drew the box 37.2px at a 16px page, not 36.
 *
 * **The inner input's resets are not zero specificity**: its border, background, padding, margin, font and outline must
 * hold for the box to be a box, and a page's ordinary rules (`input {…}`, `.x :where(input)`, Bootstrap's
 * `.form-control`) drew a box inside the box and kept the page's font size, so `sm` and `lg` read alike. So that one rule
 * is keyed `input[data-vera-input]:not(…)` (0,2,1), above those: a rule styling the input inside the box is that
 * mistake. It is outside the layer too (`WORKS`), or any of them would win. Everything else stays at zero specificity, the parts included (a page's own class on a part is deliberate
 * and wins), and `data-vera-look="none"` still drops all of it.
 */
const BOX =
  `${box(':not([hidden])')}{display:inline-flex;align-items:center;gap:.25em;vertical-align:middle;box-sizing:border-box;` +
  'min-block-size:2.25em;padding-block:0;padding-inline:.75em .5em;' +
  `border-style:solid;border-width:max(.0625em,1px);border-color:${BORDER_CONTROL};border-radius:${RADIUS};` +
  `background:${SURFACE};color:${FG};transition:border-color .15s,outline-color .15s}` +
  `${box('[data-vera-input-host="sm"]')}{font-size:.875em}` +
  `${box('[data-vera-input-host="lg"]')}{font-size:1.125em}` +
  `${box()} ${served('')}::placeholder{color:${FG_MUTED};opacity:1}` +
  `${box(':focus-within')}{outline:2px solid ${FOCUS};outline-offset:2px}` +
  `${boxWhen(':is(input[aria-invalid="true"],input:user-invalid)')}{border-color:${DANGER}}` +
  `${boxWhen('input:disabled')}{opacity:.5;cursor:not-allowed}` +
  `@media (prefers-reduced-motion:reduce){${box()}{transition:none}}` +
  `@media (forced-colors:active){${box(':focus-within')}{outline-color:Highlight}}`;

/**
 * **When there is nothing to clear**, `clearShown` as a selector, so a value, a `disabled` or a `readonly` a script writes is followed
 * with no event. Not part of the look: it holds under `data-vera-look="none"` too. Keyed on both our marks, so another component's
 * clear part, or ours after another's input, is never hidden by it. `[readonly]`, not `:read-only`, which
 * every type that takes no `readonly` (a range) matches by itself.
 */
const CLEAR_GONE =
  'input[data-vera-input]:is(:placeholder-shown,:disabled,[readonly],[aria-expanded="true"])~[data-vera-part="clear"][data-vera-input]{display:none}';

export const LOOK =
  BOX +
  `${part('clear', ':not([hidden])')},${part('reveal', ':not([hidden])')}{${BUTTON}}` +
  `${part('clear')}::before{content:"\\00d7" / ""}` +
  `${part('reveal')}::before{content:"\\25cf" / ""}` +
  `${part('reveal', '[aria-pressed="true"]')}::before{content:"\\25cb" / ""}` +
  `${part('clear')}:focus-visible,${part('reveal')}:focus-visible{outline:2px solid ${FOCUS};outline-offset:1px}` +
  `${part('loading', ':not([hidden])')}{display:inline-block;box-sizing:border-box;inline-size:1em;block-size:1em;` +
  'border:.125em solid color-mix(in srgb,currentColor 25%,transparent);border-block-start-color:currentColor;' +
  'border-radius:50%;animation:vera-input-turn .8s linear infinite}' +
  `${part('caps-lock', ':not([hidden])')}{display:inline-block;font-size:.875em}` +
  `${served('', ':has(~[data-vera-part="reveal"][data-vera-input])')}::-ms-reveal{display:none}` +
  `${served('', ':has(~[data-vera-part="clear"][data-vera-input])')}::-webkit-search-cancel-button{-webkit-appearance:none;appearance:none}` +
  '@keyframes vera-input-turn{to{transform:rotate(1turn)}}' +
  '@keyframes vera-input-pulse{50%{opacity:.35}}' +
  `@media (prefers-reduced-motion:reduce){${part('loading')}{animation:vera-input-pulse 2s ease-in-out infinite}}` +
  `@media (forced-colors:active){${part('loading')}{forced-color-adjust:none;border-color:Canvas;border-block-start-color:CanvasText}}`;

/** What stays outside the layer (`adoptOwnSheet`): the inner input's resets, which make the box a box, and the clear part's going. */
export const WORKS =
  `${inner}{flex:1;align-self:stretch;min-inline-size:0;margin:0;padding:0;border:0;background:transparent;color:inherit;font:inherit;outline:0}` +
  CLEAR_GONE;
