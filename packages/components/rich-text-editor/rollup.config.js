import { defaultRollupConfig } from '../../../defaultRollupConfig.js';
import pkg from './package.json' with { type: 'json' };

/**
 * The framework stays external: its registry and stores must be the app's own (two copies would split them). ProseMirror too, since two copies
 * of its model do not work together, and `./live` by its own name, so an app's bundler makes a lazy chunk of it.
 */
const external = [
  '@verajs/core',
  '@vera-components/rich-text-editor/live',
  'prosemirror-commands',
  'prosemirror-history',
  'prosemirror-inputrules',
  'prosemirror-keymap',
  'prosemirror-model',
  'prosemirror-schema-list',
  'prosemirror-state',
  'prosemirror-transform',
  'prosemirror-view',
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
  /** `./live`: ProseMirror over the textarea, loaded by the element when it is near. */
  defaultRollupConfig(`${pkg.filename}-live`, external, mangle, { input: 'src/live/live.ts', alwaysExternal: external }),
  /** `./list-view`: the List View plugin a page gives the editor; `./live` by its name, so the move is the editor's own copy. */
  defaultRollupConfig(`${pkg.filename}-list-view`, external, mangle, { input: 'src/list-view/list-view.ts', alwaysExternal: external }),
  /** `./outline`: the headings, written into a nav the page gives; a plugin the page adds. */
  defaultRollupConfig(`${pkg.filename}-outline`, external, mangle, { input: 'src/outline/outline.ts', alwaysExternal: external }),
  /** `./shortcuts`: the keyboard shortcuts panel, drawn into a dialog the page gives; a plugin the page adds. */
  defaultRollupConfig(`${pkg.filename}-shortcuts`, external, mangle, { input: 'src/shortcuts/shortcuts.ts', alwaysExternal: external }),
  /** `./typing`: markdown as you type; a plugin the page adds, so prosemirror-inputrules is only on the pages that ask for it. */
  defaultRollupConfig(`${pkg.filename}-typing`, external, mangle, { input: 'src/typing/typing.ts', alwaysExternal: external }),
];
