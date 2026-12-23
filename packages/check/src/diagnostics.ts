/** **`@verajs/check`'s sentences**: what is wrong, then what to do. Published as `packages/check/diagnostics.json`. */
export const PROSE: Record<string, (...args: string[]) => [what: string, fix: string]> = {
  'check-wire-from-inserts': () => ['`wire` is imported from `@verajs/inserts`, a registry core does not read in production.', 'Import it from `@verajs/core`.'],
  'check-import-map': (specifier, from) => [`This page loads \`${specifier}\` (from ${from}), and its import map gives no address for it.`, "Add it to the map's `imports`."],
  'check-import-map-ignored': (why) => [`The browser ignores this import map whole: ${why}.`, 'Until it is mended, no name in it is found.'],
  'check-two-cores': (where, copies) => [`Two copies of \`@verajs/core\` are ${where}: ${copies}. A store from one does not update a component of the other.`, 'Keep one, unless the two are meant to stay apart.'],
};
