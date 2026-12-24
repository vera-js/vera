/**
 * **<vera-signature-pad> with no look** (the `./structure` entry): the rules that hold under `data-vera-look="none"` too: the pad's size and shape, the finger that draws on it and does not scroll the page, and what hides what is `hidden`.
 * `sheet.ts` is these and the look; the build of `./structure` puts this file in its place (`defaultRollupConfig`), so it exports the same names.
 */
export const SHEET = '_$veraSignaturePadStructure$';

const PAD = '[data-vera-part="pad"]';

export const RULES =
  `:where([data-vera-signature-pad] ${PAD}){display:block;box-sizing:border-box;inline-size:100%;max-inline-size:500px;touch-action:none;user-select:none;-webkit-user-select:none;cursor:crosshair}` +
  `:where([data-vera-signature-pad] ${PAD}>svg){display:block;inline-size:100%;aspect-ratio:5/2;fill:currentColor;overflow:hidden}` +
  `:where([data-vera-signature-pad]:disabled ${PAD}){cursor:default;opacity:.5}` +
  /** A display of the look would win over the engine's own rule for `hidden`. */
  `:where([data-vera-signature-pad] ${PAD}[hidden]:not([hidden="until-found"])){display:none}`;
