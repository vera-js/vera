/**
 * **<vera-radio-group>'s look**, adopted into the host's own root, every selector `:where()` so a page's rule wins: in a document any in no layer, in a
 * shadow root any with a weight. `data-vera-look="none"` on the host drops all of it.
 *
 * **The selected state is never written by script**: `label:has(> input:checked)`. The plain look keeps the engine's own
 * radio, in the accent. `segmented`, `button` and `card` draw on the label and lay the radio over it, invisible and the size
 * of the label, so it is still what is pressed, focused and read; the ring is drawn on the label.
 *
 * **The segmented pill is one box placed by CSS anchor positioning**, never measured: the checked segment is the anchor, and
 * `anchor-scope` keeps each group to its own (without it the last group on the page wins). Where an engine lacks
 * either, the checked segment fills itself. Firefox (bug 1924226) and WebKit place the pill and do not animate it. Forced
 * colors drop every fill, so there the checked one has a border in `Highlight`.
 *
 * **`rating`** turns each label into a glyph, filled up to the choice by `:has()` on the author's own order, its text cut
 * off from sight and still the radio's name. The glyph is a CSS shape (`clip-path`), not an image: a strict CSP refuses a
 * `data:` one. An empty glyph is an outline, the same shape smaller over it, so the state is never color alone. The
 * labels touch, so a pointer crossing the row is always on one.
 */
import { ACCENT, BORDER, BORDER_CONTROL, FG, FG_MUTED, FOCUS, HOVER, RADIUS, STAR, SURFACE } from '@verajs/components-utils';
import { RULES as WORKS } from './sheet.structure.js';

export const SHEET = '_$veraRadioGroup$';

/** Not a fieldset with the mark: that one is the page's own, and its rules are `sheet.plain.ts`. On a page with both, these come last. */
const HOST = ':where([data-vera-radio-group]:not(fieldset,[data-vera-look="none"])';
/** A host of one appearance, then a rule inside it. */
const look = (appearance: string, rest: string): string => `${HOST}[appearance="${appearance}"]) ${rest}`;
/** The looks drawn on the label, as a box. */
const BOXES = ['segmented', 'button', 'card'];
const drawn = (rest: string): string => BOXES.map((appearance) => look(appearance, rest)).join();
/** The looks the radio is laid over, invisible. */
const covered = (rest: string): string => [...BOXES, 'rating'].map((appearance) => look(appearance, rest)).join();
const LABEL = ':where(label:has(> input[type="radio"]))';
const at = (state: string): string => `:where(label:has(> input[type="radio"]${state}))`;
const RADIO = ':where(label > input[type="radio"])';
const FIELDSET = ':where(fieldset)';

const GLYPH = `var(--vera-radio-group-glyph,${STAR})`;
const FILLED = `{--_vera-radio-edge:${ACCENT};--_vera-radio-inside:${ACCENT}}`;
const EMPTY = `{--_vera-radio-edge:${FG_MUTED};--_vera-radio-inside:${SURFACE}}`;
const CHOSEN = ':is(:has(> input:checked),:has(~ label > input:checked))';
/**
 * What the pointer previews: not while the keyboard is choosing, nor where a press would do nothing. The focus is asked of an
 * `input` by name: inside `:where()`, a bare `:has(:focus-visible)` costs WebKit 0.5 ms at every focus change on a page of 6,000 elements.
 */
const PREVIEW = `${HOST}[appearance="rating"]:not([readonly])) :where(fieldset:has(label:hover > input:enabled):not(:has(input:focus-visible))`;
const glyphOf = (pseudo: string): string => `${look('rating', LABEL)}::${pseudo}`;

export const RULES =
  `${HOST}){display:block}` +
  `${HOST}) ${FIELDSET}{border:0;margin:0;padding:0;min-inline-size:0;display:flex;flex-wrap:wrap;gap:4px 16px}` +
  `${HOST}) :where(legend){padding:0;margin-block-end:6px}` +
  `${HOST}[orientation="vertical"]) ${FIELDSET}{flex-direction:column;align-items:flex-start}` +
  `${HOST}) ${LABEL}{display:inline-flex;align-items:center;gap:.5em;min-block-size:24px;position:relative}` +
  `${HOST}) ${RADIO}{accent-color:${ACCENT};margin:0;flex:none;inline-size:1.125em;block-size:1.125em}` +
  `${HOST}) ${at(':disabled')}{opacity:.5}` +
  `${covered(RADIO)}{position:absolute;inset:0;inline-size:100%;block-size:100%;opacity:0;cursor:inherit}` +
  `${drawn(LABEL)}{cursor:pointer;color:${FG};box-sizing:border-box;border:1px solid transparent;border-radius:${RADIUS};padding:.375em .75em}` +
  `${drawn(at(':disabled'))}{cursor:default}` +
  `${covered(at(':focus-visible'))}{outline:2px solid ${FOCUS};outline-offset:2px}` +
  `${look('rating', FIELDSET)}{gap:0;flex-wrap:nowrap}` +
  `${look('rating', LABEL)}${EMPTY}` +
  `${look('rating', LABEL)}{display:block;flex:none;box-sizing:border-box;inline-size:max(24px,2em);block-size:max(24px,2em);` +
  'overflow:hidden;white-space:nowrap;text-indent:200%;border-radius:4px;cursor:pointer}' +
  `${HOST}[appearance="rating"]) ${at(':disabled')},${HOST}[appearance="rating"][readonly]) ${LABEL}{cursor:default}` +
  `${HOST}[appearance="rating"]) :where(label${CHOSEN})${FILLED}` +
  `@media (hover:hover){${PREVIEW} label)${EMPTY}${PREVIEW} :is(label:hover,label:has(~ label:hover)))${FILLED}}` +
  `${glyphOf('before')},${glyphOf('after')}{content:"";position:absolute;inset:12%;clip-path:${GLYPH};pointer-events:none;background:var(--_vera-radio-edge);-webkit-print-color-adjust:exact;print-color-adjust:exact}` +
  `${glyphOf('after')}{scale:.7;background:var(--_vera-radio-inside)}` +
  `${look('button', LABEL)}{background:${SURFACE};border-color:${BORDER_CONTROL}}` +
  `${look('button', at(':not(:checked,:disabled):hover'))}{background:${HOVER}}` +
  `${look('button', at(':checked'))}{border-color:${ACCENT};box-shadow:inset 0 0 0 1px ${ACCENT}}` +
  `${look('card', FIELDSET)}{gap:8px}` +
  `${look('card', LABEL)}{flex:1 1 12em;flex-direction:column;align-items:flex-start;gap:.25em;background:${SURFACE};border-color:${BORDER_CONTROL};padding:.75em 1em}` +
  `${look('card', at(':not(:checked,:disabled):hover'))}{background:${HOVER}}` +
  `${look('card', at(':checked'))}{border-color:${ACCENT};box-shadow:inset 0 0 0 1px ${ACCENT}}` +
  `${look('card', ':where([data-vera-part="title"])')}{font-weight:600}` +
  `${look('card', ':where([data-vera-part="description"])')}{color:${FG_MUTED};font-size:.875em}` +
  `${look('segmented', FIELDSET)}{display:inline-flex;flex-wrap:nowrap;gap:2px;position:relative;isolation:isolate;background:${HOVER};border:1px solid ${BORDER};border-radius:${RADIUS};padding:2px}` +
  `${look('segmented', at(':checked'))}{background:${SURFACE};border-color:${BORDER_CONTROL}}` +
  '@supports (anchor-scope:--a) and (top:anchor(top)){' +
  `${look('segmented', FIELDSET)}{anchor-scope:--_vera-radio}` +
  `${look('segmented', at(':checked'))}{anchor-name:--_vera-radio;background:none;border-color:transparent}` +
  `${HOST}[appearance="segmented"]) :where(fieldset:has(> label > input:checked))::after{content:"";position:absolute;z-index:-1;position-anchor:--_vera-radio;` +
  `inset:anchor(top) anchor(right) anchor(bottom) anchor(left);box-sizing:border-box;background:${SURFACE};border:1px solid ${BORDER_CONTROL};border-radius:${RADIUS}}}` +
  /** Only while the group is in use: a transition on an anchored inset makes Chrome lay the page out at every style read after a custom property is written on the root. Asked of the
   *  fieldset: `:focus-within` on the host, inside `:where()`, costs WebKit 1 ms at every focus change on a page of 6,000 elements. */
  `@media (prefers-reduced-motion:no-preference){${HOST}[appearance="segmented"]) :where(fieldset:is(:hover,:focus-within))::after{transition:inset 160ms ease}}` +
  '@media (forced-colors:active){' +
  `${drawn(LABEL)}{border-color:ButtonText}` +
  `${drawn(at(':checked'))}{border-color:Highlight;outline:1px solid Highlight}` +
  /** The system's own disabled color, at full strength: half of it may fall under the contrast the reader asked for. */
  `${HOST}) ${at(':disabled')}{opacity:1;color:GrayText}` +
  `${drawn(at(':disabled'))}{border-color:GrayText}` +
  `${covered(at(':focus-visible'))}{outline:2px solid Highlight}` +
  /** The glyph is a background, which forced colors replace: system colors by name. */
  `${look('rating', LABEL)}{forced-color-adjust:none}` +
  `${glyphOf('before')}{background:CanvasText}${glyphOf('after')}{background:Canvas}` +
  `${HOST}[appearance="rating"]) :where(label${CHOSEN})::before,${HOST}[appearance="rating"]) :where(label${CHOSEN})::after{background:Highlight}` +
  `${look('rating', at(':disabled'))}::before,${HOST}[appearance="rating"]) :where(label${CHOSEN}:has(> input:disabled))::after{background:GrayText}}` +
  /** Last, so that a rule that hides wins over a display of the look. */
  WORKS;
