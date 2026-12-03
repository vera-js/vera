/**
 * **The arithmetic of paths and pairs, with no DOM in it.** A folder's path ends in `/` and the top is `''`; what is before the last name is the
 * folder around it. Nothing else of a path is read, so `%`, `#` and any letter are a name's own.
 */

/** What has another path now. A folder's pair is for all below it too. */
export type FilePairs = readonly (readonly [from: string, to: string])[];

/** `'a/b/'` to `'a/'`, `'a/b.txt'` to `'a/'`, `'a/'` to `''`. */
export const parentOf = (path: string): string => path.slice(0, path.lastIndexOf('/', path.length - 2) + 1);

/** The last name in it, without a folder's `/`. */
export const nameOf = (path: string): string => path.slice(parentOf(path).length).replace(/\/$/, '');

/** The folders from the top down to `path`, without the top; `path` is the last where it is a folder. */
export const stepsTo = (path: string): string[] => {
  const steps: string[] = [];
  for (let at = path.indexOf('/'); at !== -1; at = path.indexOf('/', at + 1)) steps.push(path.slice(0, at + 1));
  return steps;
};

/** Whether `path` is `folder` or below it. */
export const within = (folder: string, path: string): boolean => folder === path || (folder.endsWith('/') && path.startsWith(folder));

/** Where `path` is after the pairs. */
export const mapped = (path: string, pairs: FilePairs): string => {
  for (const [from, to] of pairs) if (within(from, path)) return to + path.slice(from.length);
  return path;
};

/** A name that can be one in a folder: no "/", and not "." or "..", which a source that maps paths onto a disk would take for a way up. */
export const isName = (name: string): boolean => name !== '' && !name.includes('/') && name !== '.' && name !== '..';
