/**
 * **The files the root tsconfig's `paths` names for a specifier**, as TypeScript picks them: an exact key, else the
 * pattern with the longest text before its `*` (of equals, the first), its `*` filled in. None: an empty list. Whether
 * a file exists is the caller's question, since TypeScript takes the first that does.
 *
 * @param {Record<string, string[]>} paths
 * @param {string} specifier
 * @returns {string[]}
 */
export const pathsFor = (paths, specifier) => {
  if (Object.hasOwn(paths, specifier)) return paths[specifier];
  let best;
  for (const key of Object.keys(paths)) {
    const [before, after] = key.split('*');
    if (after === undefined || specifier.length < key.length - 1 || !specifier.startsWith(before) || !specifier.endsWith(after)) continue;
    if (best === undefined || before.length > best.before.length) best = { key, before, after };
  }
  if (best === undefined) return [];
  const filled = specifier.slice(best.before.length, specifier.length - best.after.length);
  return paths[best.key].map((target) => target.replace('*', filled));
};
