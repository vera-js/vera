/** An element property that says what a person did: what a control holds, whether a box is ticked or a panel is open. */
const STATE = /^(?:value|checked|selected|open)$/;
/** The elements whose `value` a person changes, and whose `value` `@verajs/ssr` serves. */
const HOLDS_VALUE = /^(?:input|textarea|select|option)$/;

/**
 * **Whether a built-in's property is recorded when server markup is adopted, and not written:** the server's default, and
 * anything a person changed before the script arrived, stand. `value` only where a person can change it: on an `<output>`,
 * a `<progress>` or a `<li>` the server serves no property, so a value recorded there was never on the page. Asked by a
 * written binding (`hydration.ts`) and by a spread's key (`spread.ts`), so the two agree.
 */
export const isPersonState = (element: Element, name: string): boolean =>
  STATE.test(name) && (name !== 'value' || HOLDS_VALUE.test(element.localName));
