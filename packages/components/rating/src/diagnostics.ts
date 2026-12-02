/** **@vera-components/rating's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one namespace),
 * so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 */
export const PROSE: Record<string, Prose> = {
  'rating-no-text': () => [
    'holds no words, and its stars are decoration, so a screen reader is told nothing.',
    'Write the rating in it: <vera-rating value="3.7">3.7 out of 5</vera-rating>. Hide the words visually if only the stars should show.',
  ],
  'rating-no-value': () => ['has no value, or one that is not a number, so every star is empty.', 'Give it the number its words say: value="3.7".'],
};
