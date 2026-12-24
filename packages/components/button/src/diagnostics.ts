/** **@vera-components/button's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 * The subject (the tag) is printed by `diagnostic` before each message, so a message never repeats it.
 */
export const PROSE: Record<string, Prose> = {
  'button-no-control': () => [
    'holds no <button> or <a>, so there is nothing to press: before its script runs and after, the page shows only text.',
    'Write the control inside it: <vera-button><button>Save</button></vera-button>.',
  ],
  'button-tag-goes': (markup) => [
    'does nothing that your own button cannot do with a mark on it, and goes away in the next minor version.',
    `Import '@vera-components/button/plain', link '@vera-components/button/button.css', and write ${markup}.`,
  ],
  'button-no-name': () => [
    'has no accessible name (no text, aria-label, aria-labelledby or title), so a screen reader announces only "button".',
    'Give an icon-only control an aria-label that says what it does.',
  ],
  'button-empty-name': () => [
    'has an aria-label or aria-labelledby that computes to an empty name, which replaces its content as the name.',
    'Remove the empty attribute, or give it text (a labelledby id must point at an element with text).',
  ],
  'button-name-mismatch': (name, visible) => [
    `is named ${name}, which does not contain its visible text ${visible}, so a speech-input user who says what they see cannot press it.`,
    'Start the aria-label with the visible text, or drop it and let the content name the control.',
  ],
  'button-unknown-word': (name, value, words) => [
    `has ${name}=${value}, which is none of its words, so no rule applies.`,
    `Write one of: ${words}.`,
  ],
  'button-root-not-adopted': () => [
    'waits in a shadow root nobody adopted: a press on it is refused, but a submit of it is not, and its words are not said.',
    "Call adopt(root), from '@vera-components/button/plain', once for that root, and link button.css in it.",
  ],
  'button-no-css': () => [
    'waits and nothing turns in it: the rules of a wait are not there, or its animation is taken off, so no screen reader is told before a press is refused.',
    'Link @vera-components/button/button.css in its document, or in its shadow root; for your own look, write data-vera-look="none" on the button.',
  ],
  'button-href-on-host': () => [
    'has an href, which <vera-button> does not read: the host is not a link.',
    'Put the href on an <a> inside it: <vera-button><a href="/next">Next</a></vera-button>.',
  ],
};
