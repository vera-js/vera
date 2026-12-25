/**
 * **The badge's look, one rule set**, on what the author writes (`data-vera-badge`, on a `<span>` most often): a static label,
 * never a control. Its value is the tone: `accent`, `success`, `warning`, `danger`, anything else neutral. Keyed on our mark,
 * never a bare element, at zero specificity (`:where`), so a page's rule wins: in a document any in no layer, in a shadow root any with a weight;
 * `data-vera-look="none"` drops it.
 *
 * - **Soft by default**, `data-vera-appearance="filled"` or `"outlined"` for the others: the soft tint is the quietest that
 *   still reads as a tone (Radix's and Chakra's default; shadcn, Mantine, Fluent and Web Awesome default to solid, Primer
 *   to outline). The text is the tone's own color, which the shared tokens hold at text contrast on the page.
 * - **Sized to the text around it** (`em`, as Web Awesome's): .75em at weight 500, 20px tall in 16px text, so a badge in a
 *   heading grows with it. Digits are tabular, so a count that changes does not jiggle (Chakra's).
 * - **The author's own hue** is `--vera-badge-color`, over the tone (an issue label's color); the tones are the shared ones.
 * - **A transparent border** in every variant, which forced colors draw, so a soft badge keeps an edge there (Fluent's).
 * - **No role**: a badge is text. One that counts something new is the author's live region, never ours (Web Awesome's
 *   `role="status"` announced every static label).
 */
import { ACCENT, ACCENT_FG, DANGER, FG_MUTED, SHOWN, SUCCESS, WARNING } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraBadgeLook$';

const BADGE = '[data-vera-badge]:not([data-vera-look="none"],[data-vera-look="none"] *)';
const at = (more = ''): string => `:where(${BADGE}${more})`;
/** The tone, the author's hue over it. */
const TONE = 'var(--vera-badge-color,var(--_vera-badge-tone))';
const tone = (name: string, color: string): string => `${at(`[data-vera-badge="${name}"]`)}{--_vera-badge-tone:${color}}`;

export const LOOK =
  `${at(SHOWN)}{--_vera-badge-tone:${FG_MUTED};display:inline-flex;align-items:center;gap:.25em;box-sizing:border-box;min-block-size:1.667em;` +
  'padding:0 .5em;border:1px solid transparent;border-radius:999px;font-size:.75em;font-weight:500;line-height:1.334;' +
  `font-variant-numeric:tabular-nums;white-space:nowrap;vertical-align:middle;color:${TONE};background:color-mix(in srgb,${TONE} 7%,transparent)}` +
  /** The words of a soft one stand on that tint: at 12% accent and success were under 4.5 to 1 on white. */
  tone('accent', ACCENT) +
  tone('success', SUCCESS) +
  tone('warning', WARNING) +
  tone('danger', DANGER) +
  `${at(':is([data-vera-appearance="filled"],[data-vera-badge-variant="solid"])')}{color:${ACCENT_FG};background:${TONE}}` +
  `${at(':is([data-vera-appearance="outlined"],[data-vera-badge-variant="outline"])')}{border-color:${TONE};background:none}`;
