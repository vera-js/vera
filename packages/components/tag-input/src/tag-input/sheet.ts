/**
 * **<vera-tag-input>'s look**, adopted into the host's own root, keyed on the element's own marks (never the tag, so
 * `defineAs` looks the same) and `:where()`, so a page's rule wins: in a document any in no layer, in a shadow root any with a weight.
 * `data-vera-look="none"` drops all of it.
 *
 * Each tag is its row, with its button inside at 24px or more. The text input keeps the page's own look, or the one
 * `<vera-input>` gives it.
 */
import { BORDER_CONTROL, DANGER, FG, FOCUS, HOVER, RADIUS, SURFACE } from '@verajs/components-utils';

/** The root's key for the rules (`adoptOwnSheet`), a `_$…$` name the minifier leaves alone. */
export const SHEET = '_$veraTagInputLook$';

const LOOKED = ':not([data-vera-look="none"],[data-vera-look="none"] *)';
const HOST = `:where([data-vera-tag-input-host]${LOOKED})`;
const part = (name: string, more = ''): string => `:where([data-vera-part="${name}"][data-vera-tag-input]${LOOKED}${more})`;

export const LOOK =
  `${HOST}{display:block}` +
  `${HOST} :where([data-vera-part="list"]:has(> [data-vera-tag-input="tag"])){display:flex;flex-wrap:wrap;gap:.375em;list-style:none;margin:0 0 .5em;padding:0}` +
  `:where([data-vera-tag-input="tag"]${LOOKED}:not([hidden])){display:inline-flex;align-items:center;gap:.25em;box-sizing:border-box;max-inline-size:100%;padding-inline:.625em .125em;border:1px solid ${BORDER_CONTROL};border-radius:${RADIUS};background:${SURFACE};color:${FG};overflow-wrap:anywhere}` +
  `${part('remove', ':not([hidden])')}{display:inline-grid;place-items:center;flex:none;box-sizing:border-box;inline-size:max(24px,1.75em);block-size:max(24px,1.75em);margin:0;padding:0;border:0;border-radius:calc(${RADIUS} * .5);background:transparent;color:inherit;font:inherit;cursor:pointer}` +
  `${part('remove', ':enabled:hover')}{background:${HOVER}}` +
  `${part('remove', ':disabled')}{opacity:.5;cursor:default}` +
  `${part('remove', ':focus-visible')}{outline:2px solid ${FOCUS}}` +
  `${part('remove')}::before{content:"\\00d7";content:"\\00d7" / ""}` +
  `${part('refusal', ':not([hidden])')}{margin:.5em 0 0;color:${DANGER}}` +
  `@media (forced-colors:active){${part('remove', ':focus-visible')}{outline-color:Highlight}${part('remove', ':disabled')}{opacity:1;color:GrayText}}` +
  /** From here on, what holds with the look off too. */
  /** A display of the look would win over the engine's own rule for `hidden`. */
  ':where([data-vera-tag-input-host][hidden]:not([hidden="until-found"]),[data-vera-tag-input-host] [data-vera-part="list"][hidden]:not([hidden="until-found"])){display:none}';
