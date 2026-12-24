/**
 * **<vera-radio-group> with no look** (the `./structure` entry): the rule that holds under `data-vera-look="none"` too. The radios are the engine's own.
 * `sheet.ts` is this and the look; the build of `./structure` puts this file in its place (`defaultRollupConfig`), so it exports the same names.
 */
export const SHEET = '_$veraRadioGroupStructure$';

/** A display of the look would win over the engine's own rule for `hidden`. */
export const RULES =
  ':where([data-vera-radio-group][hidden]:not([hidden="until-found"]),[data-vera-radio-group] :is(fieldset,label)[hidden]:not([hidden="until-found"])){display:none}';
