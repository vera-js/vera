import { defaultRollupConfig } from '../../defaultRollupConfig.js';
import pkg from './package.json' with { type: 'json' };

export default [
  defaultRollupConfig(pkg.filename, ['@verajs/inserts']),
  /** `data-vd-css`: its own file, so a page that never writes the attribute never loads the pipeline. */
  defaultRollupConfig(`${pkg.filename}-css`, [], undefined, { input: 'src/css-directive.ts' }),
  /** `data-vd-css` for served rules: the record and the removal, no pipeline. */
  defaultRollupConfig(`${pkg.filename}-css-served`, [], undefined, { input: 'src/css-served.ts' }),
];
