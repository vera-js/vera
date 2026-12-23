/** **`@verajs/check`'s sentences**: what is wrong, then what to do. Published as `packages/check/diagnostics.json`. */
export const PROSE: Record<string, (...args: string[]) => [what: string, fix: string]> = {
  'check-wire-from-inserts': () => ['`wire` is imported from `@verajs/inserts`, a registry core does not read in production.', 'Import it from `@verajs/core`.'],
};
