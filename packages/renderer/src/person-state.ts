/**
 * **Whether a built-in's property is recorded when server markup is adopted, and not written:** it says what a
 * person did (what a control holds, whether a box is ticked or a panel is open), so the server's default, and
 * anything a person changed before the script arrived, stand. `value` only where a person can change it: on an `<output>`,
 * a `<progress>` or a `<li>` the server serves no property, so a value recorded there was never on the page. Asked by a
 * written binding (`hydration.ts`) and by a spread's key (`spread.ts`), so the two agree.
 *
 * Asked of every property binding adopted, so the names are compared one by one and not by a pattern, and each caller is
 * marked to keep the call, or the minifier pastes this in as a function made anew at every binding. The two together were
 * 500 to 640 instructions for an input with two such bindings.
 */
export const isPersonState = (element: Element, name: string): boolean => {
  if (name !== 'value') return name === 'checked' || name === 'selected' || name === 'open';
  /** The elements whose `value` a person changes, and whose `value` `@verajs/ssr` serves. */
  const tag = element.localName;
  return tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'option';
};
