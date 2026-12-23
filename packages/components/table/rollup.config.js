import { defaultRollupConfig } from '../../../defaultRollupConfig.js';
import pkg from './package.json' with { type: 'json' };

/** The framework stays external: its registry and stores must be the app's own (two copies would split them). */
const external = [];
const mangle = /^_[a-z]/;

export default [
  defaultRollupConfig(pkg.filename, external, mangle, { input: 'src/index.ts', alwaysExternal: external }),
  /** `./resize`: columns resized by a handle, imported by a page that has one; the main entry imports nothing of it. */
  defaultRollupConfig(`${pkg.filename}-resize`, external, mangle, { input: 'src/resize.ts', alwaysExternal: external }),
];
