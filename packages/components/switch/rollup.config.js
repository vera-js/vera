import { defaultRollupConfig } from '../../../defaultRollupConfig.js';
import pkg from './package.json' with { type: 'json' };

/** The framework stays external: its registry and stores must be the app's own (two copies would split them). */
const external = ['@verajs/core'];
const mangle = /^_[a-z]/;

export default [
  /**
   * `.` registers (`src/register.ts`); `./element` is the options and setup with no side effect (`src/index.ts`);
   * `./look` is the look alone, for a plain input, adopted by a call (`src/look.ts`).
   */
  defaultRollupConfig(pkg.filename, external, mangle, { input: 'src/register.ts', alwaysExternal: external }),
  defaultRollupConfig(`${pkg.filename}-element`, external, mangle, { input: 'src/index.ts', alwaysExternal: external }),
  /** `./behavior`: the options and the setup without the sheet, which the kit file has (`scripts/component-kit.mjs`). */
  defaultRollupConfig(`${pkg.filename}-behavior`, external, mangle, { input: 'src/element.ts', alwaysExternal: external, kit: true }),
  defaultRollupConfig(`${pkg.filename}-look`, external, mangle, { input: 'src/look.ts', alwaysExternal: external }),
  /** `./plain`: development's checks of a switch of the page's own, which needs no script. */
  defaultRollupConfig(`${pkg.filename}-plain`, external, mangle, { input: 'src/plain.ts', alwaysExternal: external }),
  /** `./structure`: `.` with no look (`src/register-structure.ts`). */
  defaultRollupConfig(`${pkg.filename}-structure`, external, mangle, { input: 'src/register-structure.ts', alwaysExternal: external, structure: true }),
];
