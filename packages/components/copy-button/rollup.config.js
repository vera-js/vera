import { defaultRollupConfig } from '../../../defaultRollupConfig.js';
import pkg from './package.json' with { type: 'json' };

/** `announce`, a declared dependency, is imported, never inlined, so the page shares one copy. */
const external = ['@verajs/hooks/announce'];
/** The tag's file alone needs core, which must be the app's own. */
const withCore = [...external, '@verajs/core'];
const mangle = /^_[a-z]/;

export default [
  defaultRollupConfig(pkg.filename, external, mangle, { input: 'src/index.ts', alwaysExternal: external }),
  /** `./behavior`: all `.` does without the look, and the tag's setup, for the file at `./kit` (`scripts/component-kit-look.mjs`). */
  defaultRollupConfig(`${pkg.filename}-behavior`, withCore, mangle, { input: 'src/behavior.ts', alwaysExternal: withCore, kit: 'no sheet' }),
];
