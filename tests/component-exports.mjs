/**
 * **What the components export, from their manifests, published or not yet**: the import specifier of every module and of every
 * stylesheet. The suites that check each public entry read the components here, so a new one is checked without joining a list.
 */
import { readFileSync } from 'node:fs';
import { packageDirs, ROOT } from '../scripts/packages.mjs';

const entries = packageDirs()
  .filter((dir) => dir.startsWith('packages/components/'))
  .map((dir) => JSON.parse(readFileSync(`${ROOT}${dir}/package.json`, 'utf8')))
  .flatMap(({ name, exports }) => Object.keys(exports).map((subpath) => name + subpath.slice(1)));

/** Each as a specifier an app writes: `@vera-components/select/fonts`. `tests/dist.mjs` knows it without the `@`. */
export const COMPONENT_MODULES = entries.filter((specifier) => !specifier.endsWith('.css') && !specifier.endsWith('/kit'));
/** The component as one readable file, made from its sheet and its `./behavior`: a source to copy and edit, in no `dist`. */
export const COMPONENT_KITS = entries.filter((specifier) => specifier.endsWith('/kit'));
export const COMPONENT_SHEETS = entries.filter((specifier) => specifier.endsWith('.css'));

/** Entries a component, or one of its own plugins, imports for itself: a page maps them and calls nothing in them. */
export const LOADED_BY_ITS_COMPONENT = {
  '@vera-components/select/window': 'select loads it itself once its options pass 200; what it exports is select\'s own protocol with it, not an API for a page',
  '@vera-components/code-editor/live': 'the element loads it to make its editor; what it exports is the element\'s own protocol with it',
  '@vera-components/markdown-editor/live': 'the element loads it to make its editor; what it exports is the element\'s own protocol with it',
  '@vera-components/rich-text-editor/live': 'the element and its own plugins load it; what it exports is their protocol with it',
};
