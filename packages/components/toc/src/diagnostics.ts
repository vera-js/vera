/** **@vera-components/toc's diagnostics: DEVELOPMENT ONLY prose.** `defined-twice` is shared-utils'. */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'toc-tag-goes': () => [
    'does nothing that a mark on your own <nav> does not, and goes away in the next minor version.',
    `Import '@vera-components/toc/plain', link toc.css, and write <nav data-vera-toc aria-label="On this page"> around the list.`,
  ],
  'toc-no-links': () => [
    'holds no link to a part of this page, so nothing is ever current.',
    'Write the list inside it: <nav aria-label="On this page"><ol><li><a href="#intro">Intro</a></li></ol></nav>.',
  ],
  'toc-no-heading': (id) => [
    `links to ${id}, and nothing on the page has that id.`,
    'Give the heading that id, or take the link out.',
  ],
};
