/** The types that more than one file of the package uses, or that it gives out. */

/** One error part as the chooser sees it: its `data-when` (null when absent) and its own trimmed text. */
export type ErrorPart = { readonly when: string | null; readonly text: string };

/** What the count has already said: nothing, the near-the-limit warning, or the limit itself. */
export type Spoken = 0 | 1 | 2;
