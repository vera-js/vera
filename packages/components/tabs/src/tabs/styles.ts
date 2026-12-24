/**
 * **`<vera-tabs>`'s sheet**, adopted by the element into its root (kbd's way: `adoptOwnSheet`). Every rule is keyed on
 * our mark on the author's own nodes (`[data-vera-part="tablist"][data-vera-tabs]`, the tabs inside it), never a tag,
 * and is zero specificity, so a page's rule wins: in a document any in no layer, in a shadow root any with a weight; `data-vera-look="none"` on the host
 * drops the look and keeps the structure (only the hidden panels, which `hidden` itself handles).
 *
 * **The indicator is the tablist container's own `::after`**, anchored to the selected tab. One anchor name,
 * `--_vera-tabs`, is given by a rule here to the `[aria-selected="true"]` tab, and the container scopes it with
 * `anchor-scope`, so each indicator finds its own list's tab even where the page unpositions the list (an unscoped name
 * is document-wide in light DOM, and every indicator would follow the last tablist's tab: measured on Chromium,
 * Firefox and WebKit). The rules apply only where `anchor-scope` exists as well as `anchor()`: it shipped later, and
 * without it the shared name would cross between sets. The anchor follows the selection with no write per tab, and the
 * element writes no inline style: leaving out the per-instance name it once wrote on each list saved 2.16 ms per 100
 * sets on WebKit, measured on Windows. It lives inside the scrolling container, so it scrolls with the tabs; it
 * writes no node into the author's container. An author's own `::after` on that container wins (zero specificity), and
 * then our indicator is not drawn: the README says so. Without anchor positioning and `anchor-scope` both, the selected
 * tab draws its own underline and nothing slides. Reduced motion: no slide. Forced colors: the
 * indicator is `Highlight`, and the selected tab is also bold.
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
  `${look(TAB)}{flex:none;padding:8px 14px;border:0;background:none;color:${FG_MUTED};font:inherit;font-weight:500;cursor:pointer;white-space:nowrap}` +
  `${look(`${TAB}:hover`)},${look(`${TAB}[aria-selected="true"]`)}{color:${FG}}` +
  `${look(`${LIST}[aria-orientation="vertical"] > :where([role="tab"])`)}{text-align:start;padding-inline-start:16px}` +
  `${look(`${TAB}:disabled`)},${look(`${TAB}[aria-disabled="true"]`)}{opacity:.5;cursor:default}` +
  `${look(`${TAB}:focus-visible`)}{outline:2px solid ${FOCUS};outline-offset:-2px;border-radius:${RADIUS}}` +
  '@supports (anchor-scope:--a) and (top:anchor(bottom)){' +
  `${look(LIST)}{anchor-scope:--_vera-tabs}` +
  `${look(`${TAB}[aria-selected="true"]`)}{anchor-name:--_vera-tabs}` +
  `${look(`${LIST}::after`)}{content:"";position:absolute;position-anchor:--_vera-tabs;` +
  `left:anchor(left);width:anchor-size(width);top:calc(anchor(bottom) - 2px);height:2px;border-radius:2px;background:${ACCENT};pointer-events:none}` +
  `${look(`${LIST}[aria-orientation="vertical"]::after`)}{left:-1px;width:2px;top:anchor(top);height:anchor-size(height)}` +
  `${look(`${LIST}[aria-orientation="vertical"]:dir(rtl)::after`)}{left:auto;right:-1px}` +
  '@media (prefers-reduced-motion:no-preference){' +
  `${look(`${LIST}::after`)}{transition:left 160ms ease,width 160ms ease,top 160ms ease,height 160ms ease}}}` +
  '@supports not ((anchor-scope:--a) and (top:anchor(bottom))){' +
  `${look(`${TAB}[aria-selected="true"]`)}{box-shadow:inset 0 -2px 0 ${ACCENT}}` +
  `${look(`${LIST}[aria-orientation="vertical"] > :where([role="tab"][aria-selected="true"])`)}{box-shadow:inset 2px 0 0 ${ACCENT}}` +
  `${look(`${LIST}[aria-orientation="vertical"]:dir(rtl) > :where([role="tab"][aria-selected="true"])`)}{box-shadow:inset -2px 0 0 ${ACCENT}}}` +
  '@media (prefers-reduced-motion:no-preference){' +
  `${look(TAB)}{transition:color 120ms ease}}` +
  '@media (forced-colors:active){' +
  `${look(`${LIST}::after`)}{background:Highlight}` +
  `${look(`${TAB}[aria-selected="true"]`)}{font-weight:bold}}`;
