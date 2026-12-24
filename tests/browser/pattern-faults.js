/**
 * **What is wrong with a version that is out, by its id.** A version does not change, so its fault stays in it: the mend is the next one, and
 * `tests/patterns.test.mjs` refuses a line here with no newer version. `patterns.test.js` still runs all the rest of it, and wants the fault there.
 */
export const LONG_WORDS = { 'footer/1': 'a long word in the small print runs over the edge in a wide font; mended in footer/2' };

/**
 * **The versions that stand once on a page, by id, each with why.** They alone may hold ids, and each id begins with the pattern's own class. A version here
 * with no id in it is refused.
 */
export const ONCE = { 'header-menu/1': "a page has one main header, and a button names its popover by id: with no script nothing else closes on Escape and on a press outside" };
