/**
 * **<vera-tour> with no look** (the `./structure` entry): the rules that hold under `data-vera-look="none"` too: the link to the target is not shown in the step, and what hides what is `hidden`.
 * `sheet.ts` is these and the look; the build of `./structure` puts this file in its place (`defaultRollupConfig`), so it exports the same names.
 */
export const SHEET = '_$veraTourStructure$';
export const TARGET_SHEET = '_$veraTourTargetStructure$';

/** The outline of the target is look: a page draws its own at `[data-vera-tour-target]`. */
export const TARGET_LOOK = '';

export const RULES =
  /** The link is the way there for a reader of the list; in the step, the target is in view, with the look off too. */
  ':where([data-vera-tour]>[data-vera-part="panel"] [data-vera-part="target"]){display:none}' +
  /** A display of the look would win over the engine's own rule for `hidden`. */
  ':where([data-vera-tour][hidden]:not([hidden="until-found"])){display:none}';
