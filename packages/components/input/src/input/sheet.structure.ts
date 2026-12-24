/**
 * **<vera-input> with no look** (the `./structure` entry): the one rule it works by, which holds under `data-vera-look="none"` too. `sheet.ts` is this and
 * the look; the build of `./structure` puts this file in its place (`defaultRollupConfig`), so it exports the same names.
 */
export const SHEET = '_$veraInputStructure$';
/** Whether the box is drawn here, so that a border on the input inside it is one too many. */
export const BOXED: boolean = false;

/**
 * **When there is nothing to clear**, `clearShown` as a selector, so a value, a `disabled` or a `readonly` a script writes is followed
 * with no event. Not part of the look: it holds under `data-vera-look="none"` too. Keyed on both our marks, so another component's
 * clear part, or ours after another's input, is never hidden by it. `[readonly]`, not `:read-only`, which
 * every type that takes no `readonly` (a range) matches by itself.
 */
export const RULES =
  'input[data-vera-input]:is(:placeholder-shown,:disabled,[readonly],[aria-expanded="true"])~[data-vera-part="clear"][data-vera-input]{display:none}';
