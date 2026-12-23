/**
 * **The meter's look, one rule set**, on the native `<meter data-vera-meter>` the author writes: its value, `min`, `max`, `low`,
 * `high` and `optimum` are the platform's, read by assistive technology as they are. Keyed on our mark, at zero specificity
 * (`:where`), so a page's rule wins: in a document any in no layer, in a shadow root any with a weight; `data-vera-look="none"` drops it.
 *
 * - **No library read styles the native `<meter>`**: each draws a track and a fill in two boxes. The engines draw it through
 *   their own pseudo-elements, Chromium and WebKit `::-webkit-meter-*` under `appearance: none`, Firefox `::-moz-meter-bar` with
 *   its three state pseudo-classes, so each engine's rules stand alone (a selector one engine does not know drops its rule).
 * - **The fill is the tone the value earns**: in the optimum region the shared success token, one region away warning, two
 *   away danger, as the engine judges it. **A plain gauge** (no `low`, `high` or `optimum`) is the accent: a disk that is 80%
 *   full is not "good".
 * - **The track** is an 8px pill (the libraries' 6-10px) tinted from the text, with an inset ring in the control edge token,
 *   which holds 3:1 against the page, as a bar that carries a value must.
 * - **Forced colors** keep it (`forced-color-adjust: none`): a CanvasText ring, the fill Highlight.
 */
import { ACCENT, BORDER_CONTROL, DANGER, FG, SUCCESS, WARNING } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraMeterLook$';

const METER = 'meter[data-vera-meter]:not([data-vera-look="none"],[data-vera-look="none"] *)';
const at = (more = ''): string => `:where(${METER}${more})`;
const PLAIN = ':not([low],[high],[optimum])';
/** The fill's tone, on the element, so every engine's fill reads one property. */
const tone = (more: string, color: string): string => `${at(more)}{--_vera-meter-fill:${color}}`;

export const LOOK =
  `${at()}{--_vera-meter-fill:${SUCCESS};appearance:none;box-sizing:border-box;inline-size:var(--vera-meter-width,10em);block-size:.5em;margin:0;` +
  `border:0;border-radius:999px;background:color-mix(in srgb,${FG} 10%,transparent);box-shadow:inset 0 0 0 1px ${BORDER_CONTROL};overflow:hidden;vertical-align:middle}` +
  tone(PLAIN, ACCENT) +
  /** Chromium and WebKit. */
  `${at()}::-webkit-meter-bar{block-size:100%;border:0;border-radius:inherit;background:none}` +
  `${at()}::-webkit-meter-optimum-value{border-radius:inherit;background:var(--_vera-meter-fill)}` +
  `${at()}::-webkit-meter-suboptimum-value{border-radius:inherit;background:${WARNING}}` +
  `${at()}::-webkit-meter-even-less-good-value{border-radius:inherit;background:${DANGER}}` +
  /** Firefox: one bar, its state a pseudo-class of the element. */
  tone(':-moz-meter-sub-optimum', WARNING) +
  tone(':-moz-meter-sub-sub-optimum', DANGER) +
  `${at()}::-moz-meter-bar{border-radius:inherit;background:var(--_vera-meter-fill)}` +
  `@media (forced-colors:active){${at()}{forced-color-adjust:none;background:Canvas;box-shadow:inset 0 0 0 1px CanvasText;--_vera-meter-fill:Highlight}` +
  `${at()}::-webkit-meter-suboptimum-value{background:Highlight}${at()}::-webkit-meter-even-less-good-value{background:Highlight}}`;
