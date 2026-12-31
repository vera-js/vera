import { defaultRollupConfig } from '../../../defaultRollupConfig.js';
import pkg from './package.json' with { type: 'json' };

/** The hook stays external: every component on a page speaks through one live region. Only `./move` imports it. */
const external = ['@verajs/hooks/announce'];
/** The tag's file alone needs core, which must be the app's own. */
const withCore = [...external, '@verajs/core'];
const mangle = /^_[a-z]/;

export default [
  defaultRollupConfig(pkg.filename, external, mangle, { input: 'src/index.ts', alwaysExternal: external }),
  /** `./resize`: columns resized by a handle, imported by a page that has one; the main entry imports nothing of it. */
  defaultRollupConfig(`${pkg.filename}-resize`, external, mangle, { input: 'src/resize.ts', alwaysExternal: external }),
  /** `./move`: columns put in another order, as apart from the main entry. */
  defaultRollupConfig(`${pkg.filename}-move`, external, mangle, { input: 'src/move.ts', alwaysExternal: external }),
  /** `./behavior`: all `.` does without the look, and the tag's setup, for the file at `./kit` (`scripts/component-kit-look.mjs`). */
  defaultRollupConfig(`${pkg.filename}-behavior`, withCore, mangle, { input: 'src/behavior.ts', alwaysExternal: withCore, kit: 'no sheet' }),
];
