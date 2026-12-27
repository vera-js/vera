/**
 * **<vera-calendar> with no look** (the `./structure` entry): a note's text under its day, which holds under `data-vera-look="none"` too.
 * `sheet.ts` is this and the look; the build of `./structure` puts this file in its place (`defaultRollupConfig`), so it exports the same names.
 */
export const SHEET = '_$veraCalendarStructure$';

export const RULES =
  /** A note's text is the page's own word on the day; on a line of its own, or a note of 2 on day 3 would read 32. */
  ':where([data-vera-calendar] td[data-note]:not([data-note=""]))::after{content:attr(data-note);display:block}' +
  /**
   * Drawn to point to the left and to the right: right to left they change sides, so each is turned. A flex box, so no line of text is around it; what a page
   * gives may be a drawing and a word, and those stand beside each other on the word's line.
   */
  ':where([data-vera-calendar] [data-vera-part="icon"]){display:inline-flex;align-items:baseline}' +
  ':where([data-vera-calendar] [data-vera-part="icon"]:dir(rtl)){scale:-1 1}' +
  /** A display of the look would win over the engine's own rule for `hidden`. */
  ':where([data-vera-calendar][hidden]:not([hidden="until-found"])){display:none}';
