/** **`@verajs/check`'s sentences**: what is wrong, then what to do. Published as `packages/check/diagnostics.json`. */
export const PROSE: Record<string, (...args: string[]) => [what: string, fix: string]> = {
  'check-wire-from-inserts': () => ['`wire` is imported from `@verajs/inserts`, a registry core does not read in production.', 'Import it from `@verajs/core`.'],
  'check-import-map': (specifier, from) => [`This page loads \`${specifier}\` (from ${from}), and its import map gives no address for it.`, "Add it to the map's `imports`."],
  'check-import-map-ignored': (why) => [`The browser ignores this import map whole: ${why}.`, 'Until it is mended, no name in it is found.'],
  'check-no-renderer': (page, missing) => [`This component draws with \`html\`, and nothing ${page} loads ${missing}, so nothing puts it on the page.`, "Call `wire([renderer])` once, before the first component is defined: `import { renderer } from '@verajs/renderer'`."],
  'check-wire-order': (tag, page) => [`\`<${tag}>\` is defined before \`wire\` runs, since static imports run first, and it is already in ${page}: it draws nothing there until something it reads changes.`, "Put the wiring in a module of its own and import that first: `import './wire.js'`."],
  'check-unknown-option': (option, call, against, options) => [`\`${option}\` is not an option of \`${call}\`${against ? ` in ${against}, the version read against` : ''}, so it is ignored.`, `The options are ${options}.`],
  'check-old-init': () => ["Since core 0.4 `init`'s second argument is the setup, so these options are ignored.", "Write `init({ host: this, shadow: 'open' }, setup)`."],
  'check-two-cores': (where, copies) => [`Two copies of \`@verajs/core\` are ${where}: ${copies}. A store from one does not update a component of the other.`, 'Keep one, unless the two are meant to stay apart.'],
};
