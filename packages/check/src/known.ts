/**
 * Per package: the version read; for each of its bundles by file name, the names it still imports; and for each call that takes
 * options, which argument they are and their names (`schema.json`). `known.json`.
 */
export type Known = Record<string, { version: string; files: Record<string, string[]>; calls?: Record<string, { argument: number; options: string[] }> }>;
export type Bundle = { package: string; version: string; needs: string[] };

/** Every bundle we publish, by its file name. No two packages share one (`scripts/build-known.mjs` refuses it). */
export const bundlesOf = (known: Known): Map<string, Bundle> =>
  new Map(Object.entries(known).flatMap(([name, { version, files }]) => Object.entries(files).map(([file, needs]) => [file, { package: name, version, needs }])));

/** The packages of ours a text names: by name, under a scope that is ours, or by the file of a bundle we publish (`./vendor/vera.min.js`). */
export const veraIn = (text: string, bundles: Map<string, Bundle>): string[] => [
  ...[...text.matchAll(/@(?:verajs|vera-(?:components|hooks))\/[a-z\d-]+/g)].map(([name]) => name),
  ...[...text.matchAll(/[\w.-]+\.js\b/g)].flatMap(([file]) => bundles.get(file)?.package ?? []),
];
