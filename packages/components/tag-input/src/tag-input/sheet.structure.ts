/**
 * **<vera-tag-input> with no look** (the `./structure` entry): the rules that hold under `data-vera-look="none"` too: what hides what is `hidden`.
 * `sheet.ts` is these and the look; the build of `./structure` puts this file in its place (`defaultRollupConfig`), so it exports the same names.
 */
export const SHEET = '_$veraTagInputStructure$';

export const RULES =
  /** A display of the look would win over the engine's own rule for `hidden`. */
  ':where([data-vera-tag-input-host][hidden]:not([hidden="until-found"]),[data-vera-tag-input-host] [data-vera-part="list"][hidden]:not([hidden="until-found"])){display:none}';
