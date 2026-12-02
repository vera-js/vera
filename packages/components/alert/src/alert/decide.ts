/**
 * **<vera-alert>'s decisions, as pure functions of what was read**, so each is a node row with no DOM: whether it speaks
 * when it appears, and the word that says its severity.
 */

/** The severities and the English word each is said with; `neutral` (and an unknown one) has none. */
export const WORDS: Readonly<Record<string, string>> = { info: 'Information', success: 'Success', warning: 'Warning', danger: 'Error' };

/**
 * **The word, with its colon** unless it ends in punctuation of its own: the author's `variant-label` when there is one (an empty one says nothing), else the
 * English word for the severity, else none.
 */
export const wordOf = (variant: string | null, label: string | null): string => {
  const word = label ?? (variant !== null && Object.hasOwn(WORDS, variant) ? (WORDS[variant] as string) : '');
  return word.trim().replace(/[^\p{P}]$/u, '$&:');
};

/**
 * **What it says when it appears.** An alert served with the page says nothing: the reader meets it in its place. One
 * added later is said politely. `announce` decides for either (`polite`, `assertive`, `none`).
 */
export const speechOf = (announce: string | null, served: boolean): 'polite' | 'assertive' | 'none' =>
  announce === 'polite' || announce === 'assertive' || announce === 'none' ? announce : served ? 'none' : 'polite';
