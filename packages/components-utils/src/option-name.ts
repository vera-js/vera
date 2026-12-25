/**
 * **An option on the author's own element is read by its name, `data-vera-<name>`, and until the next minor version by the one before it,
 * `data-<name>`** (`data-vera-placement`, `data-placement`). A script takes the new one first. Development names the new word (`sayRenamed`, shared-utils).
 */
const before = (name: string): string => name.replace('vera-', '');

/** What an element has either name for, or null. */
export const optionOf = (element: Element, name: string): string | null => element.getAttribute(name) ?? element.getAttribute(before(name));

/** An attribute selector for either name; `test` is what follows it inside the brackets (`="x"`). */
export const either = (name: string, test = ''): string => `:is([${name}${test}],[${before(name)}${test}])`;

/** The name a text for `words()` is written by, its plural forms (`<name>-few`) counted: the one before only where the new one is not there at all. */
export const writtenAs = (element: Element, name: string): string => {
  const has = (start: string): boolean => element.getAttributeNames().some((each) => each.startsWith(start));
  return has(before(name)) && !has(name) ? before(name) : name;
};
