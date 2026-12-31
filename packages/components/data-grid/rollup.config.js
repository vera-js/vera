import { defaultRollupConfig } from '../../../defaultRollupConfig.js';
import pkg from './package.json' with { type: 'json' };

/** The framework and the hooks stay external: its registry and stores must be the app's own (two copies would split them). */
const external = ['@verajs/core', '@verajs/hooks/announce'];
const mangle = /^_[a-z]/;

export default [
  /** `.` registers (`src/register.ts`); `./element` is the options and setup with no side effect (`src/index.ts`); `./filter` registers the element with filtered rows too (`src/register-filter.ts`). */
  defaultRollupConfig(pkg.filename, external, mangle, { input: 'src/register.ts', alwaysExternal: external }),
  defaultRollupConfig(`${pkg.filename}-element`, external, mangle, { input: 'src/index.ts', alwaysExternal: external }),
  /** `./behavior`: the options and the setup without the sheet, which the kit file has (`scripts/component-kit.mjs`). */
  defaultRollupConfig(`${pkg.filename}-behavior`, external, mangle, { input: 'src/element.ts', alwaysExternal: external, kit: true }),
  /** `./plain`: the grid's `<table>` of the page, with no element and no core; `./plain-filter` with filtered rows too. */
  defaultRollupConfig(`${pkg.filename}-plain`, external, mangle, { input: 'src/plain.ts', alwaysExternal: external }),
  defaultRollupConfig(`${pkg.filename}-plain-filter`, external, mangle, { input: 'src/plain-filter.ts', alwaysExternal: external }),
  defaultRollupConfig(`${pkg.filename}-filter`, external, mangle, { input: 'src/register-filter.ts', alwaysExternal: external }),
];
