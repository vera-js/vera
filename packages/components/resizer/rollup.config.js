import { defaultRollupConfig } from '../../../defaultRollupConfig.js';
import pkg from './package.json' with { type: 'json' };

/** The framework stays external: its registry and stores must be the app's own (two copies would split them). */
const external = [];
/** The tag's file alone needs core, which must be the app's own. */
const withCore = [...external, '@verajs/core'];
const mangle = /^_[a-z]/;

export default [
  defaultRollupConfig(pkg.filename, external, mangle, { input: 'src/index.ts', alwaysExternal: external }),
  /** `./behavior`: all `.` does without the look, and the tag's setup, for the file at `./kit` (`scripts/component-kit-look.mjs`). */
  defaultRollupConfig(`${pkg.filename}-behavior`, withCore, mangle, { input: 'src/behavior.ts', alwaysExternal: withCore, kit: 'no sheet' }),
];
