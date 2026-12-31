import { defaultRollupConfig } from '../../../defaultRollupConfig.js';
import pkg from './package.json' with { type: 'json' };

/**
 * The framework stays external: its registry and stores must be the app's own (two copies would split them). CodeMirror too, since two copies of
 * its state do not work together, and `./live` by its own name, so an app's bundler makes a lazy chunk of it.
 */
const external = [
  '@verajs/core',
  '@vera-components/code-editor/live',
  '@codemirror/commands',
  '@codemirror/language',
  '@codemirror/lint',
  '@codemirror/search',
  '@codemirror/state',
  '@codemirror/view',
  '@lezer/highlight',
];
const mangle = /^_[a-z]/;

export default [
  /** `.` registers (`src/register.ts`); `./element` is the options and setup with no side effect (`src/index.ts`). */
  defaultRollupConfig(pkg.filename, external, mangle, { input: 'src/register.ts', alwaysExternal: external }),
  defaultRollupConfig(`${pkg.filename}-element`, external, mangle, { input: 'src/index.ts', alwaysExternal: external }),
  /** `./behavior`: the options and the setup without the sheet, which the kit file has (`scripts/component-kit.mjs`). */
  defaultRollupConfig(`${pkg.filename}-behavior`, external, mangle, { input: 'src/element.ts', alwaysExternal: external, kit: 'no sheet' }),
  /** `./plain`: a box of the page, with no element and no core. */
  defaultRollupConfig(`${pkg.filename}-plain`, external, mangle, { input: 'src/plain.ts', alwaysExternal: external }),
  /** `./live`: CodeMirror over the textarea, loaded by the element when it is near. */
  defaultRollupConfig(`${pkg.filename}-live`, external, mangle, { input: 'src/live/live.ts', alwaysExternal: external }),
  /** `./search`: find and replace, for a page's plugin. */
  defaultRollupConfig(`${pkg.filename}-search`, external, mangle, { input: 'src/search/search.ts', alwaysExternal: external }),
  /** `./marks`: comments and what a checker found, on the text's words. */
  defaultRollupConfig(`${pkg.filename}-marks`, external, mangle, { input: 'src/marks/marks.ts', alwaysExternal: external }),
  /** `./suggestions`: changes somebody else suggests, accepted or refused one by one. */
  defaultRollupConfig(`${pkg.filename}-suggestions`, external, mangle, { input: 'src/suggestions/suggestions.ts', alwaysExternal: external }),
  /** `./place`: the caret and undo, kept over a reload. */
  defaultRollupConfig(`${pkg.filename}-place`, external, mangle, { input: 'src/place/place.ts', alwaysExternal: external }),
];
