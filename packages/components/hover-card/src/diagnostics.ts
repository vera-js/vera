/** **@vera-components/hover-card's diagnostics: DEVELOPMENT ONLY prose.** Each is said once per card. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'hover-card-no-popover': () => [
    'has no popover attribute, so it shows as ordinary content until the first hover.',
    'Write popover="manual" on it, and the browser hides it before any script runs.',
  ],
  'hover-card-not-link': () => [
    'opens a hover card and is not a link, so touch users have no way to what the card says.',
    'Put it on an <a href> whose page has the same content. For a button, use a popover it opens.',
  ],
};
