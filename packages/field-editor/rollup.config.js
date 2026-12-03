import { defaultRollupConfig } from '../../defaultRollupConfig.js';
import pkg from './package.json' with { type: 'json' };

/** CodeMirror stays external: two copies of its state do not work together. */
const external = Object.keys(pkg.peerDependencies);

export default defaultRollupConfig(pkg.filename, external, undefined, { alwaysExternal: external });
