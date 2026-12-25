/** **What a shortcut looks like and how its symbols are spoken**, for `<vera-kbd>` and for your own `<kbd data-vera-kbd>`. */
import { lookedUnder, RADIUS } from '@verajs/components-utils';
import { AROUND, WORDS } from './words.js';

/**
 * **The look**, in the same sheet as the words, so one root adopts one sheet. Its size and padding are in `em`, so a key
 * follows the text around it at any size (a browser row: under a 20px parent they are 1.25 times those under a 16px
 * one); the borders are in `em` above a pixel floor (below). The combo takes the page's font: an engine's own `kbd` rule is `monospace`, which also shrinks the text under the generic-monospace size
 * quirk. A key is a keycap: a hairline border, a heavier one below, the shared `--vera-border` token, and colors mixed
 * from `currentColor` without it, so a key follows the color of the text it sits in (an error's red, a button's
 * label), which two schemes could not; forced colors replace all of it with the system's. Its corners are a share of
 * the shared `--vera-radius` (.35 of it: 3.5px by default), so one token rounds every component and a 13px keycap is
 * never a pill. Zero specificity, so a page's rule wins: in a document any in no layer, in a shadow root any with a weight (one rule gives mono keycaps back).
 *
 * The borders alone have a floor, 1px and 2px: an engine rounds a border to whole device pixels, so at body size
 * .0625em and .125em both drew 1px and the keycap lost its depth (a browser row). Longhands, not the `border`
 * shorthand: a shorthand holding `var()` leaves its longhands unreadable until substitution, so the parsed rule could
 * not be checked.
 *
 * A key is an INLINE box, never an inline-block: an inline box's padding and border take no part in the height of the
 * line it sits in, so a key in running text never pushes its line apart, whatever the paragraph's line height (a browser
 * row: a paragraph holding a key is as tall as one holding plain text). The price is `min-inline-size`, which an inline
 * box ignores; the inline padding keeps a one-character key from looking pinched. The other price, accepted: the
 * border and block padding still PAINT past the line box. Measured at a 16px body on Chromium, Firefox and WebKit: the
 * keycap paints 19.3px against an 18px `line-height: normal` line, 1.7 to 2.2px into the line below; at
 * `line-height: 1`, 2.7 to 3.2px; at a paragraph's usual 1.5, none (a 24px line). Going back to inline-block
 * trades that paint for a taller line, which is worse in running text. The combo is `nowrap`, so a shortcut moves to the
 * next line whole and no keycap is sliced across two (a browser row).
 */
export const lookOf = (combo: string, key: string): string =>
  `${combo}{font-family:inherit;font-size:1em;white-space:nowrap}` +
  `${key}{display:inline;padding:.05em .4em;` +
  'font-family:inherit;font-size:.85em;color:inherit;' +
  'border-style:solid;border-width:max(.0625em,1px);border-block-end-width:max(.125em,2px);' +
  'border-color:var(--vera-border,color-mix(in srgb,currentColor 30%,transparent));' +
  `border-radius:calc(${RADIUS} * .35);background:color-mix(in srgb,currentColor 6%,transparent)}` +
  `${combo} ${key}{margin-inline:.1em}`;

/** One of kbd's own parts, unless it or its `<vera-kbd>` opted out of the look (the words rule never opts out). */
const own = (name: string): string =>
  `:where([data-vera-part="${name}"][data-vera-kbd]${lookedUnder(AROUND)})`;

export const LOOK = lookOf(own('combo'), own('key')) + WORDS;
