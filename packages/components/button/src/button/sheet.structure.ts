/**
 * **<vera-button> with no look** (the `./structure` entry): the rules it works by, which hold under `data-vera-look="none"` too: the host is no box, and
 * a pending control draws its mark over its label. `sheet.ts` is these and the look; the build of `./structure` puts this file in its place
 * (`defaultRollupConfig`), so it exports the same names.
 */
export const SHEET = '_$veraButtonStructure$';

export const RULES =
  ':where([data-vera-button-host]:not([hidden])){display:contents}' +
  /** Pending: the mark is placed by the control, with no look too. The label stays in place (never swapped for a word a translator never sees), unseen, under the mark. Not `visibility: hidden`, which would take a label in an element of its own out of the name. */
  ':where([data-vera-button][data-vera-pending=""]){position:relative;-webkit-text-fill-color:transparent}' +
  ':where([data-vera-button][data-vera-pending=""]) > :where(:not([data-vera-part="pending"])){opacity:0}' +
  ':where([data-vera-part="pending"][data-vera-button-mark]:not([hidden])){position:absolute;inset:0;margin:auto;' +
  'inline-size:1em;block-size:1em;box-sizing:border-box;border:.125em solid color-mix(in srgb,currentColor 25%,transparent);' +
  'border-block-start-color:currentColor;border-radius:50%;animation:vera-button-turn .8s linear infinite}' +
  '@keyframes vera-button-turn{to{transform:rotate(1turn)}}' +
  '@keyframes vera-button-pulse{50%{opacity:.35}}' +
  '@media (prefers-reduced-motion:reduce){:where([data-vera-part="pending"][data-vera-button-mark]){animation:vera-button-pulse 2s ease-in-out infinite}}' +
  '@media (forced-colors:active){:where([data-vera-part="pending"][data-vera-button-mark]){forced-color-adjust:none;border-color:Canvas;border-block-start-color:CanvasText}}';
