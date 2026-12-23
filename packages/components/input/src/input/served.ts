/** **Which input the element serves**, and the attributes written on the one it rendered. */
import type { InputHost } from '../types.js';

/**
 * **The input the element serves: the user's own, else the default one it rendered.** The first `<input>` in the host,
 * in tree order, that is not inside another custom element (an affix holding another component, a light-DOM select's
 * search box, is that component's); the user's is preferred over ours, so an input the user adds after connect (a
 * renderer that appends a parent before its children) takes over from the default one.
 */
export const inputOf = (host: Element): HTMLInputElement | null => {
  let ours: HTMLInputElement | null = null;
  for (const input of host.querySelectorAll('input')) {
    let nested = false;
    for (let at = input.parentElement; at !== null && at !== host; at = at.parentElement)
      if (at.localName.includes('-')) {
        nested = true;
        break;
      }
    if (nested) continue;
    if (input.getAttribute('data-vera-part') !== 'input') return input;
    ours ??= input;
  }
  return ours;
};

/** Ours: the default input this element rendered (or a server rendered for it), never the user's. */
export const isOurs = (input: Element | null): boolean => input !== null && input.getAttribute('data-vera-part') === 'input';

/**
 * The served input's type, followed: for ours the host's `type` is read too, so an effect that asks runs again when it
 * changes. The user's input is read as it is served.
 */
export const typeOf = (host: InputHost, input: HTMLInputElement): string => (isOurs(input) && !host.type ? 'text' : input.type);

/** Writes an attribute where it differs; null and undefined take it off. */
export const put = (input: Element, name: string, value: string | null | undefined): void => {
  if (value === null || value === undefined) input.removeAttribute(name);
  else if (input.getAttribute(name) !== `${value}`) input.setAttribute(name, value);
};
