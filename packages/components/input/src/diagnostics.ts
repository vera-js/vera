/** **@vera-components/input's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 * The subject (the tag) is printed by `diagnostic` before each message, so a message never repeats it.
 */
export const PROSE: Record<string, Prose> = {
  'input-no-name': () => [
    'holds an input with no accessible name (no label, aria-label, aria-labelledby or title with text in it), so a screen reader announces only its type.',
    'Put it in a <label>, give it a <label for>, or wrap it in <vera-field> with a <label>.',
  ],
  'input-reveal-not-password': (type) => [
    `has reveal on an input of type ${type}, which shows its text already, so reveal does nothing.`,
    'Use reveal only with type="password".',
  ],
  'input-size-on-host': () => [
    'has a size attribute, which <vera-input> does not read (on <input> it means a width in characters).',
    'Use scale="sm|md|lg" for the size, or put size on the <input> itself.',
  ],
  'input-bad-shortcut': (written) => [
    `cannot hear the shortcut ${written}, so no key moves focus to its input.`,
    'Write one key, alone or after modifiers joined by "+": "/", "Mod+K", "F2". A named key is spelled as ARIA spells it, such as "ArrowDown".',
  ],
  'input-inner-border': () => [
    'draws a border on the input inside its box, from a rule of the page that wins over the look, so the box shows a box inside it.',
    'Put that rule in a cascade layer named before "vera", or keep it off inputs inside <vera-input>, or set data-vera-look="none" on the host to style the input yourself.',
  ],
};
