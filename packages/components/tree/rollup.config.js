import { defaultRollupConfig } from '../../../defaultRollupConfig.js';
import pkg from './package.json' with { type: 'json' };

/** The framework and the hooks stay external: its registry and stores must be the app's own (two copies would split them). */
const external = ['@verajs/core', '@verajs/hooks/announce', '@verajs/hooks/roving-focus', '@verajs/hooks/typeahead'];
const mangle = /^_[a-z]/;

export default [
  /** `.` registers (`src/register.ts`); `./element` is the options and setup with no side effect (`src/index.ts`); `./form` registers the tree as a form field (`src/register-form.ts`). */
  defaultRollupConfig(pkg.filename, external, mangle, { input: 'src/register.ts', alwaysExternal: external }),
  defaultRollupConfig(`${pkg.filename}-element`, external, mangle, { input: 'src/index.ts', alwaysExternal: external }),
  /** `./behavior`: the options and the setup without the sheet, which the kit file has (`scripts/component-kit.mjs`). */
  defaultRollupConfig(`${pkg.filename}-behavior`, external, mangle, { input: 'src/element.ts', alwaysExternal: external, kit: true }),
  /** `./plain`: the tree's `<ul>` or `<ol>` of the page, with no element and no core; `./plain-form` makes it a form field, beside it. */
  defaultRollupConfig(`${pkg.filename}-plain`, external, mangle, { input: 'src/plain.ts', alwaysExternal: external }),
  defaultRollupConfig(`${pkg.filename}-plain-form`, external, mangle, { input: 'src/plain-form.ts', alwaysExternal: external }),
  defaultRollupConfig(`${pkg.filename}-form`, external, mangle, { input: 'src/register-form.ts', alwaysExternal: external }),
];
