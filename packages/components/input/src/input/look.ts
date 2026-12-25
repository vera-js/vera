/** **The input's look, by what its box and its parts are called** (`Names`): `sheet.ts` is the element's, and `sheet.plain.ts` the page's own. Why each rule is there is in `sheet.ts`. */
import { BORDER_CONTROL, DANGER, FG, FG_MUTED, FOCUS, RADIUS, SURFACE } from '@verajs/components-utils';

type Select = (more?: string) => string;
/** How the look's selectors are written for one form: the element's, or the page's own input's. */
export type Names = {
  box: Select;
  /** The input in the box, above a page's ordinary input rules. */
  inner: string;
  part: (name: string, more?: string) => string;
  served: (value: string, more?: string) => string;
  /** The box's attribute whose value is the size. */
  size: string;
  /** What a part beside the input carries, beside its name. */
  mark: string;
  /** Where a button gets a glyph of ours: the element's always, the page's own only while it is empty. */
  glyph: string;
};

/** The edge a field has, around a box and alone. */
export const EDGE = `border-style:solid;border-width:max(.0625em,1px);border-color:${BORDER_CONTROL};border-radius:${RADIUS};background:${SURFACE};color:${FG};transition:border-color .15s,outline-color .15s`;

/** The box while the input in it matches `state` (`:focus-visible`, `:disabled`, …): the box holds only the served input. */
const boxWhen = ({ box }: Names, state: string): string => box(`:has(${state})`);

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
 * mistake. That is a shadow root's cascade: in a document the sheet is in `@layer vera`, and a page's rule in no layer wins
 * over this one too. Everything else stays at zero specificity, the parts included (a page's own class on a part is deliberate
 * and wins), and `data-vera-look="none"` still drops all of it.
 */
const boxOf = (names: Names): string => {
  const { box, inner, served, size } = names;
  return (
  `${box(':not([hidden])')}{display:inline-flex;align-items:center;gap:.25em;vertical-align:middle;box-sizing:border-box;` +
  `min-block-size:2.25em;padding-block:0;padding-inline:.75em .5em;${EDGE}}` +
  `${box(`[${size}="sm"]`)}{font-size:.875em}` +
  `${box(`[${size}="lg"]`)}{font-size:1.125em}` +
  `${inner}{flex:1;align-self:stretch;min-inline-size:0;margin:0;padding:0;border:0;background:transparent;color:inherit;font:inherit;outline:0}` +
  `${box()} ${served('')}::placeholder{color:${FG_MUTED};opacity:1}` +
  `${box(':focus-within')}{outline:2px solid ${FOCUS};outline-offset:2px}` +
  `${boxWhen(names, ':is(input[aria-invalid="true"],input:user-invalid)')}{border-color:${DANGER}}` +
  `${boxWhen(names, 'input:disabled')}{opacity:.5;cursor:not-allowed}` +
  `@media (prefers-reduced-motion:reduce){${box()}{transition:none}}` +
  `@media (forced-colors:active){${box(':focus-within')}{outline-color:Highlight}}`
  );
};

/** The box, and what stands in it. */
export const lookOf = (names: Names): string => {
  const { part, served, mark, glyph } = names;
  return (
  boxOf(names) +
  `${part('clear', ':not([hidden])')},${part('reveal', ':not([hidden])')}{${BUTTON}}` +
  `${part('clear', glyph)}::before{content:"\\00d7" / ""}` +
  `${part('reveal', glyph)}::before{content:"\\25cf" / ""}` +
  `${part('reveal', `${glyph}[aria-pressed="true"]`)}::before{content:"\\25cb" / ""}` +
  `${part('clear')}:focus-visible,${part('reveal')}:focus-visible{outline:2px solid ${FOCUS};outline-offset:1px}` +
  `${part('caps-lock', ':not([hidden])')}{display:inline-block;font-size:.875em}` +
  `${served('', `:has(~[data-vera-part="reveal"]${mark})`)}::-ms-reveal{display:none}` +
  `${served('', `:has(~[data-vera-part="clear"]${mark})`)}::-webkit-search-cancel-button{-webkit-appearance:none;appearance:none}`
  );
};

/** The turning mark: `shown` is where it is drawn, `mark` the same without what hides it. */
export const turning = (shown: string, mark: string): string =>
  `${shown}{display:inline-block;box-sizing:border-box;inline-size:1em;block-size:1em;` +
  'border:.125em solid color-mix(in srgb,currentColor 25%,transparent);border-block-start-color:currentColor;' +
  'border-radius:50%;animation:vera-input-turn .8s linear infinite}' +
  '@keyframes vera-input-turn{to{transform:rotate(1turn)}}' +
  '@keyframes vera-input-pulse{50%{opacity:.35}}' +
  `@media (prefers-reduced-motion:reduce){${mark}{animation:vera-input-pulse 2s ease-in-out infinite}}` +
  `@media (forced-colors:active){${mark}{forced-color-adjust:none;border-color:Canvas;border-block-start-color:CanvasText}}`;
