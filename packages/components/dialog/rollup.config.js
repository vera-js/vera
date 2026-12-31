import { defaultRollupConfig } from '../../../defaultRollupConfig.js';
import pkg from './package.json' with { type: 'json' };

/** The framework stays external: its registry and stores must be the app's own (two copies would split them). */
const external = ['@verajs/core'];
const mangle = /^_[a-z]/;

export default [
  /** `.` registers (`src/register.ts`); `./element` is the options and setup with no side effect (`src/index.ts`). */
  defaultRollupConfig(pkg.filename, external, mangle, { input: 'src/register.ts', alwaysExternal: external }),
  defaultRollupConfig(`${pkg.filename}-element`, external, mangle, { input: 'src/index.ts', alwaysExternal: external }),
  /** `./behavior`: the options and the setup without the sheet, which the kit file has (`scripts/component-kit.mjs`). */
  defaultRollupConfig(`${pkg.filename}-behavior`, external, mangle, { input: 'src/element.ts', alwaysExternal: external, kit: true }),
  /** `./ask`: registers the element with `dismiss="ask"` too (`src/register-ask.ts`). */
  defaultRollupConfig(`${pkg.filename}-ask`, external, mangle, { input: 'src/register-ask.ts', alwaysExternal: external }),
  /** `./confirm`: a question asked from script; it registers nothing and imports nothing from the element. */
  defaultRollupConfig(`${pkg.filename}-confirm`, external, mangle, { input: 'src/confirm.ts', alwaysExternal: external }),
  /** `./plain`: a `<dialog>` of the page, with no element and no core. */
  defaultRollupConfig(`${pkg.filename}-plain`, external, mangle, { input: 'src/plain.ts', alwaysExternal: external }),
  /** `./plain-ask`: the same, with `data-vera-dismiss="ask"` too. */
  defaultRollupConfig(`${pkg.filename}-plain-ask`, external, mangle, { input: 'src/plain-ask.ts', alwaysExternal: external }),
  /** `./structure`: `.` with no look (`src/register-structure.ts`). */
  defaultRollupConfig(`${pkg.filename}-structure`, external, mangle, { input: 'src/register-structure.ts', alwaysExternal: external, structure: true }),
];
