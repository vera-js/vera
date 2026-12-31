import { defaultRollupConfig } from '../../../defaultRollupConfig.js';
import pkg from './package.json' with { type: 'json' };

/** The framework and the hook stay external: the registry, the stores and the live region must be the app's own (two copies would split them). */
const external = ['@verajs/core', '@verajs/hooks/announce'];
const mangle = /^_[a-z]/;

export default [
  /** `.` registers (`src/register.ts`); `./element` is the options and setup with no side effect (`src/index.ts`). */
  defaultRollupConfig(pkg.filename, external, mangle, { input: 'src/register.ts', alwaysExternal: external }),
  defaultRollupConfig(`${pkg.filename}-element`, external, mangle, { input: 'src/index.ts', alwaysExternal: external }),
  /** `./behavior`: the options and the setup without the sheet, which the kit file has (`scripts/component-kit.mjs`). */
  defaultRollupConfig(`${pkg.filename}-behavior`, external, mangle, { input: 'src/element.ts', alwaysExternal: external, kit: true }),
  /** `./days-of` is arithmetic alone, and a server uses it: apart. `./views` is what a page's own view is written with. */
  defaultRollupConfig(`${pkg.filename}-days-of`, external, mangle, { input: 'src/days-of.ts', alwaysExternal: external }),
  defaultRollupConfig(`${pkg.filename}-views`, external, mangle, { input: 'src/views.ts', alwaysExternal: external }),
  /** `./week` is the views with hours, for a page that shows them. */
  defaultRollupConfig(`${pkg.filename}-week`, external, mangle, { input: 'src/week.ts', alwaysExternal: external }),
];
