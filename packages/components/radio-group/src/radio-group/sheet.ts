/**
 * **<vera-radio-group>'s look**, adopted into the host's own root, every selector `:where()` so any rule of the page wins.
 * `data-vera-look="none"` on the host drops all of it.
 *
 * **The selected state is never written by script**: `label:has(> input:checked)`. The plain look keeps the engine's own
 * radio, in the accent. `segmented`, `button` and `card` draw on the label and lay the radio over it, invisible and the size
 * of the label, so it is still what is pressed, focused and read; the ring is drawn on the label.
 *
 * **The segmented pill is one box placed by CSS anchor positioning**, never measured: the checked segment is the anchor, and
 * `anchor-scope` keeps each group to its own (without it the last group on the page wins). Where an engine lacks
 * either, the checked segment fills itself. Firefox places the pill and does not animate it (bug 1924226). Forced
 * colors drop every fill, so there the checked one has a border in `Highlight`.
 */
import { ACCENT, BORDER, BORDER_CONTROL, FG, FG_MUTED, FOCUS, HOVER, RADIUS, SURFACE } from '@verajs/components-utils';

export const SHEET = '_$veraRadioGroup$';

const HOST = ':where([data-vera-radio-group]:not([data-vera-look="none"])';
/** A host of one appearance, then a rule inside it. */
const look = (appearance: string, rest: string): string => `${HOST}[appearance="${appearance}"]) ${rest}`;
/** The looks drawn on the label. */
const drawn = (rest: string): string => ['segmented', 'button', 'card'].map((appearance) => look(appearance, rest)).join();
const LABEL = ':where(label:has(> input[type="radio"]))';
const at = (state: string): string => `:where(label:has(> input[type="radio"]${state}))`;
const RADIO = ':where(label > input[type="radio"])';
const FIELDSET = ':where(fieldset)';

export const LOOK =
  `${HOST}){display:block}` +
  `${HOST}) ${FIELDSET}{border:0;margin:0;padding:0;min-inline-size:0;display:flex;flex-wrap:wrap;gap:4px 16px}` +
  `${HOST}) :where(legend){padding:0;margin-block-end:6px}` +
  `${HOST}[orientation="vertical"]) ${FIELDSET}{flex-direction:column;align-items:flex-start}` +
  `${HOST}) ${LABEL}{display:inline-flex;align-items:center;gap:.5em;min-block-size:24px;position:relative}` +
  `${HOST}) ${RADIO}{accent-color:${ACCENT};margin:0;flex:none;inline-size:1.125em;block-size:1.125em}` +
  `${HOST}) ${at(':disabled')}{opacity:.5}` +
  `${drawn(RADIO)}{position:absolute;inset:0;inline-size:100%;block-size:100%;opacity:0;cursor:inherit}` +
  `${drawn(LABEL)}{cursor:pointer;color:${FG};box-sizing:border-box;border:1px solid transparent;border-radius:${RADIUS};padding:.375em .75em}` +
  `${drawn(at(':disabled'))}{cursor:default}` +
  `${drawn(at(':focus-visible'))}{outline:2px solid ${FOCUS};outline-offset:2px}` +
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
  `@media (prefers-reduced-motion:no-preference){${HOST}[appearance="segmented"]) :where(fieldset)::after{transition:inset 160ms ease}}` +
  '@media (forced-colors:active){' +
  `${drawn(LABEL)}{border-color:ButtonText}` +
  `${drawn(at(':checked'))}{border-color:Highlight;outline:1px solid Highlight}` +
  `${drawn(at(':disabled'))}{opacity:1;color:GrayText;border-color:GrayText}` +
  `${drawn(at(':focus-visible'))}{outline:2px solid Highlight}}`;
