/** **@vera-components/kbd's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 * The subject (the tag) is printed by `diagnostic` before each message, so a message never repeats it.
 */
export const PROSE: Record<string, Prose> = {
  'kbd-wrong-element': (tag) => [`is on a <${tag}>, which nothing reads as keys.`, 'Write the mark on a <kbd>.'],
  'kbd-no-keys': (name) => ['has no keys, so there is nothing to spell.', `Give it keys, such as ${name}="Mod+K".`],
  'kbd-unknown-platform': (name, given) => [
    `has ${name}=${given}, which is not apple, windows or other, so the reader's own platform is used.`,
    'Use one of the three, or leave it out to follow the reader.',
  ],
};
