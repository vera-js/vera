/** **@vera-components/spinner's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 * The subject (the tag) is printed by `diagnostic` before each message, so a message never repeats it.
 */
export const PROSE: Record<string, Prose> = {
  'spinner-tag-goes': (markup) => [
    'does nothing that your own element cannot do with a mark on it, and goes away in the next minor version.',
    `Link '@vera-components/spinner/spinner.css', import '@vera-components/spinner/plain', and write ${markup}.`,
  ],
  'spinner-silent': () => [
    'has no words, and nothing around it says that it is busy, so a screen reader is told nothing while it spins.',
    'Give it some, label="Loading" on the tag or data-vera-wait="Loading" on your own element, set aria-busy="true" on the element that is loading, or put it in a button that waits.',
  ],
};
