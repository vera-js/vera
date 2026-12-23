/**
 * **The empty state's look, one rule set**, on what the author writes (`data-vera-empty-state` on a `<section>` or `<div>`):
 * what a view says when it has nothing yet. Keyed on our mark, at zero specificity (`:where`), so a page's rule wins: in a document any in no layer, in a
 * shadow root any with a weight; `data-vera-look="none"` drops it.
 *
 * - **A centered column**: an `icon` part, the author's own heading (any of `h2` to `h4`: a look cannot choose the level, so the
 *   author does, as Primer's `as` does), a line of muted text no wider than 40 characters and balanced, and an `actions` row.
 * - **It fits where it is** (Primer's idea, which a container query does there): roomy in a page, tighter in a narrow panel,
 *   by the width of the box it is in, not the screen's. Its padding is a share of that width, clamped: a container query
 *   cannot style the box it measures, and this needs no wrapper.
 * - **In a card** (`data-vera-card`) it adds no padding: the card's is enough.
 * - **The icon** sits in a tile tinted from the text (shadcn's), 2.5em, or bare at 3em with `data-vera-part="icon"` on an `img`.
 */
import { FG, FG_MUTED, RADIUS, SHOWN } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraEmptyStateLook$';

const EMPTY = '[data-vera-empty-state]:not([data-vera-look="none"],[data-vera-look="none"] *)';
const at = (more = ''): string => `:where(${EMPTY}${more})`;

export const LOOK =
  `${at(SHOWN)}{display:flex;flex-direction:column;align-items:center;gap:.5em;box-sizing:border-box;padding:clamp(2em,10%,3em) clamp(1em,5%,2em);text-align:center}` +
  /** In a card the padding is the card's: two would stack. A card whose look is off drops this one's whole look too. */
  `:where([data-vera-card]>${EMPTY}){padding:0}` +
  `${at(`>[data-vera-part="icon"]:not(img)${SHOWN}`)}{display:grid;place-items:center;inline-size:2.5em;block-size:2.5em;margin-block-end:.5em;` +
  `border-radius:${RADIUS};background:color-mix(in srgb,${FG} 8%,transparent);color:${FG_MUTED};font-size:1.25em}` +
  `${at('>img[data-vera-part="icon"]')}{inline-size:3em;block-size:3em;margin-block-end:.5em;object-fit:contain}` +
  `${at('>:is(h2,h3,h4)')}{margin:0;font-size:1.125em;font-weight:600;line-height:1.3}` +
  `${at('>p')}{max-inline-size:40ch;margin:0;color:${FG_MUTED};font-size:.875em;text-wrap:balance}` +
  `${at(`>[data-vera-part="actions"]${SHOWN}`)}{display:flex;flex-wrap:wrap;justify-content:center;gap:.75em;margin-block-start:.75em}`;
