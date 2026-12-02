/** The nearest `lang` around `element`, through shadow hosts; `undefined`, the reader's own, when it is absent or no language tag. */
export const languageOf = (element: Element): string | undefined => {
  let at: Element | null = element;
  while (at !== null) {
    const found: Element | null = at.closest('[lang]');
    if (found !== null) {
      try {
        return Intl.getCanonicalLocales(found.getAttribute('lang') ?? '')[0];
      } catch {
        return undefined;
      }
    }
    at = (at.getRootNode() as ShadowRoot).host ?? null;
  }
  return undefined;
};

/**
 * **A user-facing string: the host's attribute, else the English default.** With a `count`, `<name>-<plural category>` (one,
 * few, other…, in the language around the host) is asked first, and `fallback` is the English one and other. The values
 * are put in by one pass, so a file named "{max}" stays its own name.
 */
export const words = (host: Element, name: string, fallback: string | readonly [one: string, other: string], values: Readonly<Record<string, string | number>> = {}): string => {
  const { count } = values;
  const language = languageOf(host);
  const plural = typeof count === 'number' ? host.getAttribute(`${name}-${new Intl.PluralRules(language).select(count)}`) : null;
  const text = plural ?? host.getAttribute(name) ?? (typeof fallback === 'string' ? fallback : fallback[count === 1 ? 0 : 1]);
  return text.replace(/\{(\w+)\}/g, (whole, key: string) => {
    if (!Object.hasOwn(values, key)) return whole;
    const value = values[key];
    return typeof value === 'number' ? new Intl.NumberFormat(language).format(value) : value;
  });
};
