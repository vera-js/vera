/**
 * **The card's look, one rule set**, on what the author writes (`data-vera-card` on an `<article>`, `<section>` or `<div>`), its
 * parts by `data-vera-part`. Keyed on our mark, at zero specificity (`:where`), so a page's rule wins: in a document any in no layer, in a shadow root any
 * with a weight; `data-vera-look="none"` drops it.
 *
 * - **A surface with an edge**: the shared surface fill, a 1px border in the border token, 1.5 times the shared radius (12px;
 *   the libraries' 8-12px), and `--vera-card-padding` (1.5em: 24px in 16px text) on every side. Flat by default;
 *   `data-vera-card="raised"` adds the shared shadow (shadcn, Primer and Web Awesome ship one; Mantine and Fluent do not).
 * - **One padding variable**; a stat or an empty state inside adds none of its own, so nothing restates it.
 * - **Parts**: `header`, `title`, `description`, `footer` (a row of actions, at the end), and `media`, which bleeds to the card's
 *   edges (Mantine's and Fluent's negative margins), its corners the card's own less the border (Web Awesome's inner radius).
 * - **The whole card as one link** (Primer's): a `data-vera-part="link"` covers the card with its hit area, so one link is one
 *   tab stop and one name; other controls inside sit above it and stay their own. Its focus ring is drawn on the card where the engine has
 *   `:has()`, else on the link. The price, Primer's too: text in the card cannot be selected by dragging over it.
 */
import { BORDER, FG_MUTED, FOCUS, RADIUS, SHADOW, SHOWN, SURFACE } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraCardLook$';

const CARD = '[data-vera-card]:not([data-vera-look="none"],[data-vera-look="none"] *)';
const at = (more = ''): string => `:where(${CARD}${more})`;
const part = (name: string, more = ''): string => `:where(${CARD}>[data-vera-part="${name}"]${more})`;
const PAD = 'var(--vera-card-padding,1.5em)';
const OUTER = `calc(${RADIUS} * 1.5)`;

export const LOOK =
  `${at(SHOWN)}{position:relative;display:flex;flex-direction:column;gap:1em;box-sizing:border-box;padding:${PAD};` +
  `border:1px solid ${BORDER};border-radius:${OUTER};background:${SURFACE};overflow-wrap:anywhere}` +
  `${at('[data-vera-card="raised"]')}{box-shadow:${SHADOW}}` +
  `${part('header', SHOWN)}{display:flex;flex-direction:column;gap:.25em}` +
  `:where(${CARD} [data-vera-part="title"]){margin:0;font-size:1.125em;font-weight:600;line-height:1.3}` +
  `:where(${CARD} [data-vera-part="description"]){margin:0;color:${FG_MUTED};font-size:.875em}` +
  `${part('footer', SHOWN)}{display:flex;flex-wrap:wrap;gap:.75em;align-items:center;margin-block-start:auto}` +
  `${part('media', SHOWN)}{display:block;margin-inline:calc(-1 * ${PAD});max-inline-size:none;inline-size:calc(100% + 2 * ${PAD})}` +
  `${part('media', ':first-child')}{margin-block-start:calc(-1 * ${PAD});border-start-start-radius:calc(${OUTER} - 1px);border-start-end-radius:calc(${OUTER} - 1px)}` +
  `${part('media', ':last-child')}{margin-block-end:calc(-1 * ${PAD});border-end-start-radius:calc(${OUTER} - 1px);border-end-end-radius:calc(${OUTER} - 1px)}` +
  /** The link's hit area: the card's own corners, less its edge, so no square corner sticks out past a round one. */
  `:where(${CARD} [data-vera-part="link"])::after{content:"";position:absolute;inset:0;border-radius:calc(${OUTER} - 1px)}` +
  /** The ring moves to the card only where the engine has :has(); without it (Firefox 120) the link keeps its own. */
  `@supports selector(:has(*)){:where(${CARD} [data-vera-part="link"]:focus-visible){outline:none}` +
  `${at(':has([data-vera-part="link"]:focus-visible)')}{outline:2px solid ${FOCUS};outline-offset:2px}}` +
  `:where(${CARD} :is(a,button,input,select,textarea,summary):not([data-vera-part="link"])){position:relative;z-index:1}`;
