/** **@vera-components/toc's diagnostics: DEVELOPMENT ONLY prose.** `defined-twice` is shared-utils'. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'toc-no-links': () => [
    'holds no link to a part of this page, so nothing is ever current.',
    'Write the list inside it: <nav aria-label="On this page"><ol><li><a href="#intro">Intro</a></li></ol></nav>.',
  ],
  'toc-no-heading': (id) => [
    `links to ${id}, and nothing on the page has that id.`,
    'Give the heading that id, or take the link out.',
  ],
};
