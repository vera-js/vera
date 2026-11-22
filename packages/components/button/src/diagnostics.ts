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
  'button-no-name': () => [
    'holds a control with no accessible name (no text, aria-label, aria-labelledby or title), so a screen reader announces only "button".',
    'Give an icon-only control an aria-label that says what it does.',
  ],
  'button-empty-name': () => [
    'holds a control whose aria-label or aria-labelledby computes to an empty name, which replaces its content as the name.',
    'Remove the empty attribute, or give it text (a labelledby id must point at an element with text).',
  ],
  'button-name-mismatch': (name, visible) => [
    `holds a control named ${name}, which does not contain its visible text ${visible}, so a speech-input user who says what they see cannot press it.`,
    'Start the aria-label with the visible text, or drop it and let the content name the control.',
  ],
  'button-href-on-host': () => [
    'has an href, which <vera-button> does not read: the host is not a link.',
    'Put the href on an <a> inside it: <vera-button><a href="/next">Next</a></vera-button>.',
  ],
};
