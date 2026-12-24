/**
 * **`<vera-tabs>`'s sheet**, adopted by the element into its root (kbd's way: `adoptOwnSheet`). Every rule is keyed on
 * our mark on the author's own nodes (`[data-vera-part="tablist"][data-vera-tabs]`, the tabs inside it), never a tag,
 * and is zero specificity, so a page's rule wins: in a document any in no layer, in a shadow root any with a weight; `data-vera-look="none"` on the host
 * drops the look and keeps the structure (only the hidden panels, which `hidden` itself handles).
 *
 * **The indicator is the chosen tab's own `::after`**, at rest plain CSS, so nothing has to follow a resize or a font. At a change `element.ts` plays it once from the
 * place it had (`slide`). It was one `::after` of the list, anchored to the chosen tab, with a transition: no engine but Chromium moves between two anchors
 * (Firefox 159 and WebKit 27 put it straight there). An author's own `::after` on the chosen tab wins (zero specificity), and is what is
 * played then: the README says so. Reduced motion: no slide. Forced colors: the indicator is `Highlight`, and the selected tab is also bold.
 */
import { ACCENT, BORDER, FG, FG_MUTED, FOCUS, RADIUS, SHOWN } from '@verajs/components-utils';

export const SHEET = '_$veraTabs$';

/** The list is the host's child: tabs inside a panel are asked for their own host's look. */
const look = (selector: string): string => `:where([data-vera-tabs]:not([data-vera-look="none"])) > ${selector}`;
const LIST = ':where([data-vera-part="tablist"][data-vera-tabs])';
const TAB = `${LIST} > :where([role="tab"])`;

export const RULES =
  `${look(`:where([data-vera-part="tablist"][data-vera-tabs]${SHOWN})`)}{position:relative;display:flex;gap:2px;overflow-x:auto;scrollbar-width:thin;border-block-end:1px solid ${BORDER}}` +
  `${look(`${LIST}[aria-orientation="vertical"]`)}{flex-direction:column;overflow-x:visible;border-block-end:0;border-inline-start:1px solid ${BORDER}}` +
  `${look(TAB)}{position:relative;flex:none;padding:8px 14px;border:0;background:none;color:${FG_MUTED};font:inherit;font-weight:500;cursor:pointer;white-space:nowrap}` +
  `${look(`${TAB}:hover`)},${look(`${TAB}[aria-selected="true"]`)}{color:${FG}}` +
  `${look(`${LIST}[aria-orientation="vertical"] > :where([role="tab"])`)}{text-align:start;padding-inline-start:16px}` +
  `${look(`${TAB}:disabled`)},${look(`${TAB}[aria-disabled="true"]`)}{opacity:.5;cursor:default}` +
  `${look(`${TAB}:focus-visible`)}{outline:2px solid ${FOCUS};outline-offset:-2px;border-radius:${RADIUS}}` +
  /** The chosen tab's own line. Logical, so right to left needs no rule; `element.ts` plays it from the tab before. */
  `${look(`${TAB}[aria-selected="true"]::after`)}{content:"";position:absolute;inset:auto 0 0;block-size:2px;border-radius:2px;background:${ACCENT};pointer-events:none}` +
  `${look(`${LIST}[aria-orientation="vertical"] > :where([role="tab"][aria-selected="true"])::after`)}{inset-block:0;inset-inline:-1px auto;inline-size:2px;block-size:auto}` +
  '@media (prefers-reduced-motion:no-preference){' +
  `${look(TAB)}{transition:color 120ms ease}}` +
  '@media (forced-colors:active){' +
  `${look(`${TAB}[aria-selected="true"]::after`)}{background:Highlight}` +
  `${look(`${TAB}[aria-selected="true"]`)}{font-weight:bold}}`;
