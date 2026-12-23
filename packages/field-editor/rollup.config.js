import { defaultRollupConfig } from '../../defaultRollupConfig.js';
import pkg from './package.json' with { type: 'json' };

/** CodeMirror stays external: two copies of its state do not work together. */
const external = Object.keys(pkg.peerDependencies);

export default [
  defaultRollupConfig(pkg.filename, external, undefined, { alwaysExternal: external }),
  /** Not through the index: an editor without find would import CodeMirror's search all the same, and marks and suggestions are for a page that has some. */
  defaultRollupConfig(`${pkg.filename}-search`, external, undefined, { input: 'src/search.ts', alwaysExternal: external }),
  defaultRollupConfig(`${pkg.filename}-marks`, external, undefined, { input: 'src/marks.ts', alwaysExternal: external }),
  defaultRollupConfig(`${pkg.filename}-suggestions`, external, undefined, { input: 'src/suggestions.ts', alwaysExternal: external }),
  defaultRollupConfig(`${pkg.filename}-place`, external, undefined, { input: 'src/place.ts', alwaysExternal: external }),
];
