/** **@vera-components/input's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 * The subject (the tag) is printed by `diagnostic` before each message, so a message never repeats it.
 */
export const PROSE: Record<string, Prose> = {
  'input-tag-goes': (markup) => [
    'does nothing that marks on your own <input> do not, and goes away in the next minor version.',
    `Import '@vera-components/input/plain', link input.css, and write ${markup}. Where something stands beside it, put both in an element of yours with data-vera-input-box: <button type="button" data-vera-part="clear" aria-label="Clear" tabindex="-1"></button>, and the README has the others.`,
  ],
  'input-wrong-element': (tag) => [`is on a <${tag}>.`, 'Write the mark on the <input>; the element around it has data-vera-input-box.'],
  'input-no-placeholder': () => [
    'has a clear button and no placeholder, so nothing in the page says that it is empty, and the button is always there.',
    'Write placeholder=" " (one space) on the <input> where it has no words of its own.',
  ],
  'input-bare-button': () => [
    'has a clear or a reveal part that is no <button type="button"> with a name, so it sends the form, or a screen reader says only "button".',
    'Write <button type="button" data-vera-part="reveal" aria-label="Show password" aria-pressed="false"></button>.',
  ],
  'input-no-name': () => [
    'has an input with no accessible name (no label, aria-label, aria-labelledby or title with text in it), so a screen reader announces only its type.',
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
    'Put that rule in a cascade layer named before "vera", or keep it off inputs in such a box, or set data-vera-look="none" on the box to style the input yourself.',
  ],
};
