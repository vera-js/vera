/**
 * **The suggestions as plain data**: what a text finds, which row a key moves to, and whether a text is one of them. No
 * state, and no DOM but the nodes a row carries.
 */

/** One suggestion. */
export type Row = {
  value: string;
  label: string;
  disabled: boolean;
  /** The value and the label, folded, with a line break between: a typed text holds none, so it never matches across. */
  text: string;
  /** The author's own `<option>` or row: the newest one, where the page wrote an equal one again. */
  source: HTMLElement;
  /** What is shown for it: the author's own row, or ours, made when it is first drawn. */
  node: HTMLElement | null;
};

/**
 * A text as it is searched: lower case in its language, then without its marks. In that order, for Turkish: "İ" is "i"
 * in lower case, and would be a dotless "ı" with its dot taken off first.
 */
export const fold = (text: string, language: string | undefined): string => text.toLocaleLowerCase(language).normalize('NFD').replace(/\p{M}/gu, '');

/** The rows that hold `query`, in the page's own order. The spaces around it are a keyboard's, not the user's. */
export const matching = (rows: readonly Row[], query: string, language: string | undefined): Row[] => {
  const wanted = fold(query.trim(), language);
  return rows.filter((row) => row.text.includes(wanted));
};

/** The place after a move of `by` among `count` rows, wrapping through the input itself, which is -1. */
export const placeAfter = (at: number, by: 1 | -1, count: number): number => ((at + 1 + by + count + 1) % (count + 1)) - 1;

/** The text is a suggestion that can be chosen, whatever its case. Marks count here: the text is sent as it is. */
export const isSuggestion = (rows: readonly Row[], text: string, language: string | undefined): boolean => {
  const lower = text.toLocaleLowerCase(language);
  return rows.some((row) => !row.disabled && row.value.toLocaleLowerCase(language) === lower);
};
