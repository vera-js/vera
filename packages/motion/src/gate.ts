/** An escape, a string, or `:hover` itself: an escaped `\:hover` in a class name and one inside a string are text. */
const HOVER = /\\[^]|"(?:\\[^]|[^"\\])*"|'(?:\\[^]|[^'\\])*'|:hover(?![\w-])/gi;

/**
 * **A `when` selector as it reads where nothing hovers**, or null when it does not name `:hover`. A tap on a touch screen
 * leaves `:hover` matching until the next tap elsewhere, so a rule that names it holds only under `(hover: hover)`, and
 * this is the selector of its twin under `(hover: none)`: `.a:hover, .a:focus-visible` still answers the focus.
 * `:not(*)` matches nothing, so `:not(:hover)` reads as "not hovered", which is true there. **The twin never holds where a
 * pointer hovers**: under a `:not()` it is the wider of the two, and it would keep `.a:not(:hover)` matched while hovered.
 */
export const unhovered = (when: string): string | null => {
  let named = false;
  const text = when.replace(HOVER, (found) => (found.length === 6 && found[0] === ':' ? ((named = true), ':not(*)') : found));
  return named ? text : null;
};

/** The query a rule that names `:hover` holds under, and its twin's: exact complements, so one device reads one rule. */
export const HOVERS = '(hover: hover)';
export const TOUCHES = '(hover: none)';
