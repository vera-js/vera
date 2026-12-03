/** **Whether a text is one of the suggestions.** No state and no DOM. */
import type { Suggestion } from '@verajs/components-utils';

/** The text is a suggestion that can be chosen, whatever its case. Marks count here: the text is sent as it is. */
export const isSuggestion = (rows: readonly Suggestion[], text: string, language: string | undefined): boolean => {
  const lower = text.toLocaleLowerCase(language);
  return rows.some((row) => !row.disabled && row.value.toLocaleLowerCase(language) === lower);
};
