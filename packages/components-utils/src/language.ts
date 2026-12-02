/**
 * The language a text is written in: the nearest `lang` around `element`, through shadow hosts (where `closest`
 * stops); `undefined`, the reader's own, when there is none or it is not a language tag.
 */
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
