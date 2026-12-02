/**
 * **<vera-file-input>'s look**, adopted into the host's own root, keyed on the element's own marks (never the tag, so
 * `defineAs` looks the same) and `:where()`, so any rule of the page wins. `data-vera-look="none"` drops all of it.
 *
 * The native input stays in sight: it is what is focused, so the ring is on it, and its button is the one drawn. The host is
 * the drop zone. While files are over it the border turns solid as well as accented, so the state is never color alone.
 */
import { ACCENT, BORDER, BORDER_CONTROL, DANGER, FG, FG_MUTED, FOCUS, HOVER, RADIUS, SURFACE } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraFileInputLook$';

const LOOKED = ':not([data-vera-look="none"],[data-vera-look="none"] *)';
const host = (more = ''): string => `:where([data-vera-file-input-host]${LOOKED}${more})`;
const input = (more = ''): string => `:where(input[data-vera-file-input]${LOOKED}${more})`;
const part = (name: string, more = ''): string => `:where([data-vera-part="${name}"][data-vera-file-input]${LOOKED}${more})`;

export const LOOK =
  `${host()}{display:block;box-sizing:border-box;padding:1em;border:max(.125em,1px) dashed ${BORDER_CONTROL};border-radius:${RADIUS};background:${SURFACE};color:${FG}}` +
  `${host('[data-dragging]')}{border-style:solid;border-color:${ACCENT};background:${HOVER}}` +
  `${host(':has(input[data-vera-file-input]:disabled)')}{opacity:.5}` +
  `${input()}{font:inherit;color:inherit;max-inline-size:100%;min-block-size:24px}` +
  `${input(':focus-visible')}{outline:2px solid ${FOCUS};outline-offset:2px}` +
  `${input()}::file-selector-button{font:inherit;min-block-size:2.25em;padding-inline:.75em;margin-inline-end:.75em;border:1px solid ${BORDER_CONTROL};border-radius:${RADIUS};background:${SURFACE};color:${FG};cursor:pointer}` +
  `${part('list', ':not([hidden])')}{display:grid;gap:.5em;list-style:none;margin:.75em 0 0;padding:0}` +
  `${part('file')}{display:flex;flex-wrap:wrap;align-items:center;gap:.25em .75em;padding:.5em;border:1px solid ${BORDER};border-radius:${RADIUS}}` +
  `${part('file', '[data-invalid]')}{border-color:${DANGER};border-inline-start-width:4px}` +
  `${part('preview')}{inline-size:3em;block-size:3em;object-fit:cover;border-radius:calc(${RADIUS} * .5)}` +
  `${part('name')}{flex:1;min-inline-size:8em;overflow-wrap:anywhere}` +
  `${part('size')}{color:${FG_MUTED};font-variant-numeric:tabular-nums}` +
  `${part('reason', ':not([hidden])')}{order:1;flex:1 0 100%;color:${DANGER}}` +
  /** What the page adds to a row (a progress bar) has a line of its own. */
  `:where([data-vera-part="file"][data-vera-file-input]${LOOKED} > :not([data-vera-file-input])){order:1;flex:1 0 100%}` +
  `${part('remove', ':not([hidden])')}{display:inline-grid;place-items:center;flex:none;box-sizing:border-box;inline-size:max(24px,1.75em);block-size:max(24px,1.75em);margin:0;padding:0;border:0;border-radius:calc(${RADIUS} * .5);background:transparent;color:inherit;font:inherit;cursor:pointer}` +
  `${part('remove', ':enabled:hover')}{background:${HOVER}}` +
  `${part('remove', ':disabled')}{cursor:default}` +
  `${part('remove', ':focus-visible')}{outline:2px solid ${FOCUS};outline-offset:2px}` +
  `${part('remove')}::before{content:"\\00d7";content:"\\00d7" / ""}` +
  `${part('refusal', ':not([hidden])')}{margin:.75em 0 0;color:${DANGER}}` +
  `@media (prefers-reduced-motion:no-preference){${host()}{transition:border-color .15s,background-color .15s}}` +
  `@media (forced-colors:active){${host('[data-dragging]')}{border-color:Highlight}${input(':focus-visible')},${part('remove', ':focus-visible')}{outline-color:Highlight}${part('remove', ':disabled')}{color:GrayText}}` +
  /** Last: a display above would win over the engine's own rule for `hidden`. */
  ':where([data-vera-file-input-host][hidden]:not([hidden="until-found"])){display:none}';
