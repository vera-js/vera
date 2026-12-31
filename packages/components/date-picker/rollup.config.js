import { defaultRollupConfig } from '../../../defaultRollupConfig.js';
import pkg from './package.json' with { type: 'json' };

/** The framework stays external (two copies would split its registry and stores), and so does the calendar: one tag, one copy. */
const external = ['@verajs/core', '@vera-components/calendar', '@vera-components/calendar/structure'];
const mangle = /^_[a-z]/;

export default [
  /** `.` registers (`src/register.ts`); `./element` is the options and setup with no side effect (`src/index.ts`). */
  defaultRollupConfig(pkg.filename, external, mangle, { input: 'src/register.ts', alwaysExternal: external }),
  defaultRollupConfig(`${pkg.filename}-element`, external, mangle, { input: 'src/index.ts', alwaysExternal: external }),
  /** `./behavior`: the options and the setup without the sheet, which the kit file has (`scripts/component-kit.mjs`). */
  defaultRollupConfig(`${pkg.filename}-behavior`, external, mangle, { input: 'src/element.ts', alwaysExternal: external, kit: true }),
  /** `./plain`: a box around a date input of the page, with no element and no core. */
  defaultRollupConfig(`${pkg.filename}-plain`, external, mangle, { input: 'src/plain.ts', alwaysExternal: external }),
  /** `./structure`: `.` with no look (`src/register-structure.ts`). */
  defaultRollupConfig(`${pkg.filename}-structure`, external, mangle, { input: 'src/register-structure.ts', alwaysExternal: external, structure: true }),
];
