import { defaultRollupConfig } from '../../../defaultRollupConfig.js';
import pkg from './package.json' with { type: 'json' };

/**
 * The framework stays external: its registry and stores must be the app's own (two copies would split them). CodeMirror too, since two copies of
 * its state do not work together, and `./live` by its own name, so an app's bundler makes a lazy chunk of it.
 */
const external = [
  '@verajs/core',
  '@vera-components/markdown-editor/live',
  '@vera-components/markdown-editor/unseen',
  '@vera-components/markdown-editor/cells',
  '@codemirror/commands',
  '@codemirror/lang-markdown',
  '@codemirror/language',
  '@codemirror/search',
  '@codemirror/state',
  '@codemirror/view',
  '@lezer/common',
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
  /** `./link-card`: a card for the link the caret is in. */
  defaultRollupConfig(`${pkg.filename}-link-card`, external, mangle, { input: 'src/link-card/link-card.ts', alwaysExternal: external }),
  /** `./outline`: the headings in a nav of the page's, and a section's move. */
  defaultRollupConfig(`${pkg.filename}-outline`, external, mangle, { input: 'src/outline/outline.ts', alwaysExternal: external }),
  /** `./paste`: a paste with formatting, as Markdown. */
  defaultRollupConfig(`${pkg.filename}-paste`, external, mangle, { input: 'src/paste/paste.ts', alwaysExternal: external }),
  /** `./images`: the text's images, drawn in it. */
  defaultRollupConfig(`${pkg.filename}-images`, external, mangle, { input: 'src/images/images.ts', alwaysExternal: external }),
  /** `./pictures`: `./images` by the name it had, for one version. */
  defaultRollupConfig(`${pkg.filename}-pictures`, external, mangle, { input: 'src/pictures/pictures.ts', alwaysExternal: external }),
  /** `./uploads`: files sent where they were dropped, and their addresses in the text. */
  defaultRollupConfig(`${pkg.filename}-uploads`, external, mangle, { input: 'src/uploads/uploads.ts', alwaysExternal: external }),
  /** `./suggest`: a menu at the caret, by signs of the page's. */
  defaultRollupConfig(`${pkg.filename}-suggest`, external, mangle, { input: 'src/suggest/suggest.ts', alwaysExternal: external }),
  /** `./tables`: commands for the rows and columns of the table the caret is in. */
  defaultRollupConfig(`${pkg.filename}-tables`, external, mangle, { input: 'src/tables/tables.ts', alwaysExternal: external }),
  /** `./raw`: stretches of the page's own language, left as they are. */
  defaultRollupConfig(`${pkg.filename}-raw`, external, mangle, { input: 'src/raw/raw.ts', alwaysExternal: external }),
  /** `./typography`: the quotes of the text's language, dashes and an ellipsis, as one types. */
  defaultRollupConfig(`${pkg.filename}-typography`, external, mangle, { input: 'src/typography/typography.ts', alwaysExternal: external }),
  /** `./unseen`: editing beside signs that are never seen, loaded by the element for `symbols="never"`. */
  defaultRollupConfig(`${pkg.filename}-unseen`, external, mangle, { input: 'src/unseen/unseen.ts', alwaysExternal: external }),
  /** `./cells`: a table that is typed in as a table, loaded by `./unseen` where the text has one. */
  defaultRollupConfig(`${pkg.filename}-cells`, external, mangle, { input: 'src/cells/cells.ts', alwaysExternal: external }),
  /** `./place`: the caret and undo, kept over a reload. */
  defaultRollupConfig(`${pkg.filename}-place`, external, mangle, { input: 'src/place/place.ts', alwaysExternal: external }),
];
