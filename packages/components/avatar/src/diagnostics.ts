/** **@vera-components/avatar's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 */
export const PROSE: Record<string, Prose> = {
  'avatar-tag-goes': (markup) => [
    'does nothing that a mark on an element of yours does not, and goes away in the next minor version.',
    `Import '@vera-components/avatar/plain', link avatar.css, and write ${markup}, with your <img> and your status in it, whose data-status is data-vera-status there.`,
  ],
  'avatar-wrong-element': () => ['is on the <img> itself, and nothing can be drawn over that.', 'Write it on an element around the <img>: <span data-vera-avatar><img src="…" alt="Ada Lovelace"></span>.'],
  'avatar-no-name': (name) => [
    'holds no <img> and has no name, so it shows a person and a screen reader is told nothing.',
    `Give it ${name}="Ada Lovelace", or aria-hidden="true" when the name is written beside it.`,
  ],
  'avatar-no-alt': () => [
    "holds an <img> with no alt, so the picture has no name while it shows, and before the script runs.",
    'Write alt="Ada Lovelace" on the <img>, or alt="" when the name is written beside it.',
  ],
  'avatar-status-silent': () => [
    'holds a status part with no text, so the status is only a color and a shape.',
    'Write the word in it, which the look hides and a screen reader speaks: <span data-vera-part="status">Online</span>.',
  ],
};
