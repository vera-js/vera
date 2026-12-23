/**
 * **<vera-transfer-list>'s sheet**, adopted into the host's own root. Zero specificity, and `data-vera-look="none"` on the host drops
 * it. The two lists stand side by side where both have room and one above the other where not, with no query of any box. The
 * look of each list is its own element's; here are only what an entry adds, the note shown while nothing is chosen, and a checkbox `max`
 * holds back.
 */
import { FG, FG_MUTED, FOCUS, HOVER, RADIUS } from '@verajs/components-utils';

export const SHEET = '_$veraTransferList$';

const HOST = '[data-vera-transfer-list]:not([data-vera-look="none"])';
const on = (selector: string): string => `:where(${HOST}${selector})`;
const REMOVE = ' [data-vera-part="chosen"] button[data-vera-part="remove"]';

export const LOOK =
  `${on('')}{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14em),1fr));gap:12px;align-items:start;color:${FG}}` +
  `${on(REMOVE)}{display:inline-grid;place-items:center;box-sizing:border-box;min-inline-size:max(24px,1.75em);min-block-size:max(24px,1.75em);margin-inline-start:4px;padding:0;border:0;border-radius:${RADIUS};background:none;color:${FG_MUTED};font:inherit;vertical-align:middle;cursor:pointer;touch-action:manipulation}` +
  `${on(`${REMOVE}:hover`)}{background:${HOVER};color:${FG}}` +
  `${on(`${REMOVE}:disabled`)}{opacity:.4;background:none;cursor:default}` +
  `${on(`${REMOVE}:focus-visible`)}{outline:2px solid ${FOCUS};outline-offset:2px}` +
  `${on(' [data-vera-part="empty"]')}{color:${FG_MUTED}}` +
  /** The box alone: in a `<vera-listbox>` it is hidden, and the option has that element's own look for it. */
  `${on(' li input[type="checkbox" i][aria-disabled="true"]')}{opacity:.5;cursor:not-allowed}` +
  `@media (forced-colors:active){${on(`${REMOVE}:disabled`)}{opacity:1;color:GrayText}}`;

/** What holds with the look off too, outside the layer (`adoptOwnSheet`). */
export const WORKS =
  /** A display of the look would win over the engine's own rule for `hidden`. */
  `:where([data-vera-transfer-list],[data-vera-transfer-list]${REMOVE}):where([hidden]:not([hidden="until-found"])){display:none}`;
