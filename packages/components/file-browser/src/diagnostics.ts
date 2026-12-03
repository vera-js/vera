/** **@vera-components/file-browser's diagnostics: DEVELOPMENT ONLY prose.** */
import type { Prose } from '@verajs/shared-utils';

export const PROSE: Record<string, Prose> = {
  'file-browser-source': () => [
    'has no source with a list method, so there is nothing to show.',
    'Give it one: element.source = { list: (path, { signal }) => fetch(…).then((answer) => answer.json()) }.',
  ],
  'file-browser-folder': (path: string) => [
    `was given "${path}", and only a folder's path ends in "/", so it cannot be told whether it is one.`,
    "End every folder's path in \"/\", and no file's.",
  ],
};
