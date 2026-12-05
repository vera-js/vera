/** **@vera-components/lightbox's diagnostics: DEVELOPMENT ONLY prose.** `defined-twice` is shared-utils'. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'lightbox-no-links': () => [
    'holds no links, so it has nothing to open.',
    'Write each picture as a link to its full size around its thumbnail: <a href="full.jpg"><img src="thumb.jpg" alt="The harbor"></a>.',
  ],
};
