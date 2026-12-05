import { languageOf } from './language.js';

/**
 * One plural rule and one number format per language, kept for the page's life: `words()` runs at every render of every
 * component that says something, and each `Intl` constructor resolves its locale again: measured in Node on Windows, a
 * call that makes both took 21 to 29 µs and one that keeps them 0.9 µs (1.0 to 1.8 cold), three fresh processes. Keyed
 * by the language tag (`''` for the reader's own), so a page holds one per language it uses, never one per element.
 */
const plurals = new Map<string, Intl.PluralRules>();
const numbers = new Map<string, Intl.NumberFormat>();
const kept = <T>(made: Map<string, T>, language: string | undefined, make: new (language?: string) => T): T => {
  const key = language ?? '';
  let one = made.get(key);
  if (one === undefined) made.set(key, (one = new make(language)));
  return one;
};

/**
 * **A user-facing string: the host's attribute, else the English default.** With a `count`, `<name>-<plural category>` (one,
 * few, other…, in the language around the host) is asked first, and `fallback` is the English one and other. The values
 * are put in by one pass, so a file named "{max}" stays its own name.
 */
export const words = (host: Element, name: string, fallback: string | readonly [one: string, other: string], values: Readonly<Record<string, string | number>> = {}): string => {
  const { count } = values;
  const language = languageOf(host);
  const plural = typeof count === 'number' ? host.getAttribute(`${name}-${kept(plurals, language, Intl.PluralRules).select(count)}`) : null;
  const text = plural ?? host.getAttribute(name) ?? (typeof fallback === 'string' ? fallback : fallback[count === 1 ? 0 : 1]);
  return text.replace(/\{(\w+)\}/g, (whole, key: string) => {
    if (!Object.hasOwn(values, key)) return whole;
    const value = values[key];
    return typeof value === 'number' ? kept(numbers, language, Intl.NumberFormat).format(value) : value;
  });
};
