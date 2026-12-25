import type { Bundle, Known } from './types.js';

/** Every bundle we publish, by its file name. No two packages share one (`scripts/build-known.mjs` refuses it). */
export const bundlesOf = (known: Known): Map<string, Bundle> =>
  new Map(Object.entries(known).flatMap(([name, { version, files, draws }]) =>
    Object.entries(files).map(([file, needs]): [string, Bundle] => [file, { package: name, version, needs, draws: draws?.files.includes(file) ? draws.tag : undefined }])));

/** The packages of ours a text names: by name, under a scope that is ours, or by the file of a bundle we publish (`./vendor/vera.min.js`). */
export const veraIn = (text: string, bundles: Map<string, Bundle>): string[] => [
  ...[...text.matchAll(/@(?:verajs|vera-(?:components|hooks))\/[a-z\d-]+/g)].map(([name]) => name),
  ...[...text.matchAll(/[\w.-]+\.js\b/g)].flatMap(([file]) => bundles.get(file)?.package ?? []),
];
