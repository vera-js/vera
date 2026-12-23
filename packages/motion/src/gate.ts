/** An escape, a string, or `:hover` itself: an escaped `\:hover` in a class name and one inside a string are text. */
const HOVER = /\\[^]|"(?:\\[^]|[^"\\])*"|'(?:\\[^]|[^'\\])*'|:hover(?![\w-])/gi;

/**
 * **A `when` selector as it reads where nothing hovers**, or null when it does not name `:hover`. A tap on a touch screen
 * leaves `:hover` matching until the next tap elsewhere, so a rule that names it holds only under `(hover: hover)`, and
 * this is the selector of the rule beside it for every device: `.a:hover, .a:focus-visible` still answers the focus.
 * `:not(*)` matches nothing, so `:not(:hover)` reads as "not hovered", which is true there.
 */
export const unhovered = (when: string): string | null => {
  let named = false;
  const text = when.replace(HOVER, (found) => (found.length === 6 && found[0] === ':' ? ((named = true), ':not(*)') : found));
  return named ? text : null;
};

/** The query a rule that names `:hover` holds under. */
export const HOVERS = '(hover: hover)';
