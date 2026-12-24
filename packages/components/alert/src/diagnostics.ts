/** **@vera-components/alert's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/** This package's own codes; `defined-twice` is shared-utils'. The subject (the tag) is printed before each message. */
export const PROSE: Record<string, Prose> = {
  'alert-tag-goes': (markup) => [
    'does nothing that your own element cannot do with a mark on it, and goes away in the next minor version.',
    `Link '@vera-components/alert/alert.css', import '@vera-components/alert/plain', and write ${markup}…</div> around what is in it.`,
  ],
  'alert-language': (lang, word) => [
    `is in a ${lang} part of the page and says its severity in English ("${word}").`,
    'Give it a variant-label in the page\'s language, such as variant-label="Attention" on the tag or data-vera-variant-label="Attention" on your own element.',
  ],
  'alert-close-name': () => [
    'has a close button with no name, so a screen reader says only "button".',
    'Give it text, or an aria-label such as "Dismiss".',
  ],
};
