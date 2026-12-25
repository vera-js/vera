/** **@vera-components/rating's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one namespace),
 * so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 */
export const PROSE: Record<string, Prose> = {
  'rating-tag-goes': (markup) => [
    'does nothing that a mark on an element of yours does not, and goes away in the next minor version.',
    `Import '@vera-components/rating/plain', link rating.css, and write ${markup}, with your words in it.`,
  ],
  'rating-no-text': () => [
    'holds no words, and its stars are decoration, so a screen reader is told nothing.',
    'Write the rating in it, such as "3.7 out of 5". Hide the words visually if only the stars should show.',
  ],
  'rating-no-value': (name) => ['has no value, or one that is not a number, so no star is filled.', `Give it the number its words say: ${name}="3.7".`],
};
