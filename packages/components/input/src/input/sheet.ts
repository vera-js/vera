/**
 * **<vera-input>'s look, one rule set**, adopted by the element into the root it renders in (`adoptOwnSheet`), so the
 * clear and reveal buttons are seen whether or not the app wired `@verajs/styles` (without it they would be empty
 * buttons, named but invisible).
 *
 * - **Keyed on our own part attributes, never the tag**, so `defineAs('my-input')` looks the same: the part's name
 *   AND `data-vera-input`, the mark every part this element writes carries. Part names are one vocabulary shared by
 *   every component, so a rule on the name alone styled any component's `clear` (a browser row, red on all three).
 * - **Zero specificity** (`:where`), so a page's rule wins: in a document any in no layer, in a shadow root any with a weight (a utility class on a part
 *   included).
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

import { lookedUnder } from '@verajs/components-utils';
import { lookOf, turning } from './look.js';
import { box, inner, part } from './selectors.js';
import { RULES as WORKS } from './sheet.structure.js';
import type { Names } from '../types.js';

/** The root's key for the input's rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraInputLook$';

/**
 * The served input, found by our mark (valued with the host's scale), unless it or its host opted out of the
 * look. A descendant test, not a child one: the input may sit in a wrapper inside the host.
 */
const served = (value: string, more = ''): string =>
  `:where(input[data-vera-input${value}]${lookedUnder('[data-vera-input-host]')}${more})`;

/** The marks the element writes, on its host and on each part of its own. */
const NAMES: Names = { box, inner, part, served, size: 'data-vera-input-host', mark: '[data-vera-input]', glyph: '' };

export const BOXED: boolean = true;

export const RULES =
  lookOf(NAMES) +
  turning(part('loading', ':not([hidden])'), part('loading')) +
  /** Last, so that a rule that hides wins over a display of the look. */
  WORKS;
