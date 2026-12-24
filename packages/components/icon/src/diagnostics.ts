/** **@vera-components/icon's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

/**
 * This package's own codes. `defined-twice` is shared-utils' (one text for every component, one code in one
 * namespace), so it is never repeated here: two packages that each listed it would be refused by `sync-diagnostics`.
 * The subject (the tag) is printed by `diagnostic` before each message, so a message never repeats it.
 */
export const PROSE: Record<string, Prose> = {
  'icon-tag-goes': (markup) => [
    'does nothing that your own <svg> does not, and goes away in the next minor version.',
    `Link icon.css and write ${markup}. Import '@vera-components/icon/plain' for the checks in development.`,
  ],
  'icon-untold': () => [
    'is neither hidden from a screen reader nor named for it, so some read out that there is an image and not which.',
    'Beside its word write aria-hidden="true"; where it stands alone, role="img" and aria-label="Saved".',
  ],
  'icon-wrong-element': (tag) => [`is on a <${tag}>.`, 'Write the mark on the <svg> itself.'],
  'icon-two-sources': () => [
    'has both a child <svg> and a src, so the child is shown and src is ignored.',
    'Keep one: the child <svg>, or src.',
  ],
  'icon-scheme': () => [
    'is not rendered: only a relative URL or http(s) on this page\'s own origin is allowed.',
    'Serve the sprite from your own origin, or write the drawing in the <svg> itself.',
  ],
  'icon-cross-origin': () => [
    'is on another origin, and the platform renders <use> only from the page\'s own origin, so nothing would show.',
    'Serve the sprite from your own origin, or write the drawing in the <svg> itself.',
  ],
};
