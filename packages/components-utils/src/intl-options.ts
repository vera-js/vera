import type { IntlOptions } from './types.js';

/** The element's attributes among `names`, as options. On an element of the page's own each has `prefix` before it, `data-vera-`. */
export const optionsOf = (host: Element, names: readonly string[], prefix = ''): IntlOptions => {
  const options: IntlOptions = {};
  for (const name of names) {
    const value = host.getAttribute(prefix + name);
    if (value !== null) options[name.replace(/-./g, (dash) => dash[1].toUpperCase())] = value;
  }
  return options;
};

/**
 * **The options that stand.** `make` throws for options Intl refuses, and Intl does not say which, so they are added one
 * at a time and each refused one is left out (and named to `refused`): one typo costs one option, never the whole text.
 */
export const standing = (make: (options: IntlOptions) => unknown, options: IntlOptions, refused?: (name: string, value: string) => void): IntlOptions => {
  const kept: IntlOptions = {};
  try {
    make(options);
    return options;
  } catch {
    for (const [name, value] of Object.entries(options))
      try {
        make({ ...kept, [name]: value });
        kept[name] = value;
      } catch {
        refused?.(name, value);
      }
  }
  return kept;
};
