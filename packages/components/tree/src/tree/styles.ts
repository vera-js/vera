/**
 * **`<vera-tree>`'s sheet**, adopted by the element into its root (`adoptOwnSheet`). Every rule is keyed on our marks on
 * the author's own lists (`[data-vera-part="tree"]`, the `role` the element writes on each item and group) and is zero
 * specificity, so a page's rule wins: in a document any in no layer, in a shadow root any with a weight; `data-vera-look="none"` on the host drops the look
 * and keeps the structure (collapsed groups are `hidden`, which needs no rule).
 *
 * **Indentation comes from nesting**: each group is padded on its inline start, so depth needs no inline style and no
 * per-item write, and logical properties turn it in right to left. A branch's label draws a chevron `::before`, turned by
 * `[aria-expanded="true"]`; a leaf's label keeps the same room, so labels line up. The chevron is a shape (the text color
 * clipped to a triangle), not a character: as the character U+25B8 in `content`, 150 of them cost Firefox 159 on
 * Windows about 86 ms on first render (50 trees: 122 ms against 36 ms with ASCII `>` in its place, 30 pages each), a
 * font fallback per glyph. A clip, not an SVG mask, since a `data:` URL is refused by a strict `img-src` policy; in
 * forced colors the chevron keeps the text color, which the system has already forced. `data-vera-guides` on the host draws a
 * guide line down each group. The focused item and a selected one are marked; forced colors use `Highlight`.
 *
 * **The rename field** starts its text where the label's starts: the label's padding and chevron room, less the field's own
 * padding and border. The label it stands for is `hidden`, which the label's `display` would overrule without its rule.
 *
 * **Where a drag would put its items** is `data-vera-drop`: empty on the branch they would go into, whose label is outlined; `before` or
 * `after` on the item they would go beside, whose top or bottom edge has a line. The line is a border of a pseudo-element of the item, as
 * wide as the item, so it starts at the item's own indent. A negative margin takes back its height, so nothing shifts. An inset shadow on
 * the item would be under its label's background and its group's, and forced colors drop shadows; they keep a border. Only the
 * pseudo-element is positioned, to be over a chosen label's background, and it is no target, or it would take the drag it shows.
 */
import { BORDER, BORDER_CONTROL, DANGER, FG, FOCUS, HOVER, RADIUS, SURFACE } from '@verajs/components-utils';

export const SHEET = '_$veraTree$';

const TREE = ':where([data-vera-part="tree"])';
const look = (selector: string): string => `:where([data-vera-tree]:not([data-vera-look="none"])) ${selector}`;
const ITEM = `${TREE} :where([role="treeitem"])`;
const LABEL = `${ITEM} > :where([data-vera-part="label"])`;
const GROUP = `${TREE} :where([role="group"])`;
/** The edge of an item a drag would put its items at. */
const EDGE = `content:"";display:block;position:relative;block-size:0;border-block-start:2px solid ${FOCUS};pointer-events:none`;
const FIELD = '[data-vera-part="rename"]';

export const LOOK =
  `${look(TREE)},${look(GROUP)}{list-style:none;margin:0;padding:0}` +
  `${look(GROUP)}{padding-inline-start:1.25em}` +
  `${look(ITEM)}{outline:none}` +
  `${look(LABEL)}{display:flex;align-items:center;gap:.25em;padding:2px 6px;border-radius:${RADIUS};color:inherit;text-decoration:none;cursor:default}` +
  `${look(`${ITEM} > :where([data-vera-part="label"][hidden])`)}{display:none}` +
  `${look(`${ITEM} > :where(${FIELD})`)}{box-sizing:border-box;min-block-size:24px;max-inline-size:calc(100% - 1.25em - 1px);margin:0;margin-inline-start:calc(1.25em + 1px);padding:1px 4px;border:1px solid ${BORDER_CONTROL};border-radius:${RADIUS};background:${SURFACE};color:${FG};font:inherit}` +
  `${look(`${ITEM} > :where(${FIELD}[aria-invalid="true"])`)}{border-color:${DANGER}}` +
  `${look(`${ITEM} > :where(${FIELD}:focus-visible)`)}{outline:2px solid ${FOCUS};outline-offset:-1px}` +
  `${look(`${LABEL}::before`)}{content:"";flex:none;inline-size:1em;text-align:center}` +
  `${look(`${ITEM}[aria-expanded] > [data-vera-part="label"]::before`)}{block-size:1em;background:currentColor;clip-path:polygon(30% 22%,78% 50%,30% 78%);transition:rotate 120ms ease}` +
  `${look(`${ITEM}[aria-expanded="true"] > [data-vera-part="label"]::before`)}{rotate:90deg}` +
  `:where([data-vera-tree]:not([data-vera-look="none"]):dir(rtl)) ${ITEM}[aria-expanded="false"] > [data-vera-part="label"]::before{rotate:180deg}` +
  `${look(`${ITEM}:focus-visible > [data-vera-part="label"]`)}{outline:2px solid ${FOCUS};outline-offset:-2px}` +
  `${look(`${ITEM}[aria-selected="true"] > [data-vera-part="label"]`)},${look(`${ITEM}[aria-current="page"] > [data-vera-part="label"]`)}{background:${HOVER};font-weight:600}` +
  `${look(`${ITEM}[aria-busy="true"] > [data-vera-part="label"]`)},${look(`${ITEM} > :where([data-vera-cut] > [data-vera-part="label"])`)}{opacity:.6}` +
  `${look(`${ITEM} > :where([data-vera-drop=""] > [data-vera-part="label"])`)},${look(`${TREE}:where([data-vera-drop=""])`)}{outline:2px solid ${FOCUS};outline-offset:-2px}` +
  `${look(`${ITEM}:where([data-vera-drop="before"])::before`)}{${EDGE};margin-block-end:-2px}` +
  `${look(`${ITEM}:where([data-vera-drop="after"])::after`)}{${EDGE};margin-block-start:-2px}` +
  `:where([data-vera-tree][data-vera-guides]:not([data-vera-look="none"])) ${GROUP}{margin-inline-start:.75em;padding-inline-start:.5em;border-inline-start:1px solid ${BORDER}}` +
  '@media (prefers-reduced-motion:reduce){' +
  `${look(`${LABEL}::before`)}{transition:none}}` +
  '@media (forced-colors:active){' +
  /** Out of forcing, or the engine paints a plate of Canvas behind the text, and HighlightText is not for Canvas: black on black in one theme. */
  `${look(`${ITEM}[aria-selected="true"] > [data-vera-part="label"]`)}{forced-color-adjust:none;background:Highlight;color:HighlightText}` +
  `${look(`${ITEM}[aria-expanded] > [data-vera-part="label"]::before`)}{forced-color-adjust:none}}`;
