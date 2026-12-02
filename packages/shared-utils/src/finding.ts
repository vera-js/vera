/**
 * **What a typed text finds among rows of text**, for a component whose user types to find one (combobox, command palette).
 */

/**
 * A text as it is searched: lower case in its language, then without its marks. In that order, for Turkish: "İ" is "i"
 * in lower case, and would be a dotless "ı" with its dot taken off first.
 */
export const fold = (text: string, language: string | undefined): string => text.toLocaleLowerCase(language).normalize('NFD').replace(/\p{M}/gu, '');

/** The rows whose `text`, folded already, holds `query`, in their own order. The spaces around it are a keyboard's, not the user's. */
export const matching = <R extends { text: string }>(rows: readonly R[], query: string, language: string | undefined): R[] => {
  const wanted = fold(query.trim(), language);
  return rows.filter((row) => row.text.includes(wanted));
};
