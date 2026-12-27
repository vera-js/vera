import { defaultRollupConfig } from '../../defaultRollupConfig.js';
import pkg from './package.json' with { type: 'json' };

/**
 * **One bundle per hook**, `vera-hooks-<hook>`, as directives builds one per pack: a page loads only the hooks it uses,
 * and the prefix keeps a hook's file apart from a component's of the same name (`vera-listbox` is the component).
 *
 * What a hook leaves external is exactly what its own package did before the hooks became one: the framework stays
 * external where a hook imports it (its registry and stores must be the app's own; two copies would split them), and
 * selectable reaches light-dismiss by its specifier, so a page that loads both holds one light-dismiss (typeahead, which
 * keeps nothing between callers, it takes from its source). Everything else a
 * hook imports (the private `shared-*` helpers) is inlined into its file.
 *
 * Built in this order, one after another: light-dismiss's declarations are written before selectable's, which import them.
 */
const mangle = /^_[a-z]/;
const hook = (name, external = []) =>
  defaultRollupConfig(`${pkg.filename}-${name}`, external, mangle, { input: `src/${name}/index.ts`, alwaysExternal: external });

export default [
  hook('anchor'),
  hook('announce'),
  hook('focus-handoff'),
  hook('labeled'),
  hook('light-dismiss'),
  hook('roving-focus'),
  hook('selectable', ['@verajs/core', '@verajs/hooks/light-dismiss']),
  hook('sortable'),
  hook('typeahead'),
  hook('virtual-range'),
];
