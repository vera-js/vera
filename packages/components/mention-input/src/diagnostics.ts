/** **@vera-components/mention-input's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 */
export const PROSE: Record<string, Prose> = {
  'mention-input-no-field': () => ['has no <textarea> or text input inside, so it does nothing.', 'Write your own field in it: <vera-mention-input><label>Comment <textarea name="body"></textarea></label>…</vera-mention-input>.'],
  'mention-input-no-name': () => ['serves a field with no accessible name, and its list takes the same name.', 'Put the field in a <label>, or give it a <label for>, an aria-label or an aria-labelledby.'],
  'mention-input-english-words': (language, names) => [`is in a page written in ${language}, and some of what it says is in English.`, `Give it ${names} in that language.`],
};
