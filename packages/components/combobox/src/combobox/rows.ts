/** **What a text is to the suggestions**: one of them, or the start of one. No state and no DOM. */
import { fold } from '@verajs/components-utils';
import type { Suggestion } from '@verajs/components-utils';

/** The text is a suggestion that can be chosen, whatever its case. Marks count here: the text is sent as it is. */
export const isSuggestion = (rows: readonly Suggestion[], text: string, language: string | undefined): boolean => {
  const lower = text.toLocaleLowerCase(language);
  return rows.some((row) => !row.disabled && row.value.toLocaleLowerCase(language) === lower);
};

/**
 * The first suggestion that can be chosen and starts with the text, case and marks aside, and the whole text it makes: the
 * text as it was typed, then the rest of the value.
 */
export const completionOf = <R extends Suggestion>(rows: readonly R[], text: string, language: string | undefined): { row: R; whole: string } | null => {
  const wanted = fold(text, language);
  for (const row of rows) {
    if (row.disabled || !row.text.startsWith(wanted)) continue;
    /** Folding changes lengths, so the place is looked for: the last one that folds to the text, so a mark stays with its letter. */
    let at = 0;
    let end = -1;
    for (const char of row.value) {
      at += char.length;
      if (fold(row.value.slice(0, at), language) === wanted) end = at;
      else if (end >= 0) break;
    }
    if (end >= 0) return { row, whole: text + row.value.slice(end) };
  }
  return null;
};
