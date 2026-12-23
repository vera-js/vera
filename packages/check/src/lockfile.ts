/** One installed copy of a package, by its folder. */
export type Copy = { path: string; version: string };

type Entry = { name?: string; version?: string; link?: boolean };

const entriesOf = (lockfile: string): [path: string, entry: Entry][] | null => {
  try {
    const packages: unknown = JSON.parse(lockfile)?.packages;
    return typeof packages === 'object' && packages !== null ? Object.entries(packages as Record<string, Entry>) : null;
  } catch {
    return null;
  }
};
/** The package an entry is a copy of, by its real name; undefined for the project itself, a workspace's folder and its link. */
const packageOf = ([path, { name, link }]: [string, Entry]): string | undefined => {
  const folder = /(?:^|\/)node_modules\/((?:@[^/]+\/)?[^/]+)$/.exec(path)?.[1];
  return link || folder === undefined ? undefined : (name ?? folder);
};

/**
 * **Every installed copy of `name`**, from the text of an npm `package-lock.json`, or null when it is not one this reads: npm 6
 * wrote no `packages`, and a file cut short is no JSON. A workspace's link is not a copy: it is the folder it points at, which
 * is listed under its own path and is the package itself, not an install of it. **An alias is a copy** (`"core-old":
 * "npm:@verajs/core@0.4"`): npm writes the real name into the entry when the folder's is another.
 */
export const copiesOf = (name: string, lockfile: string): Copy[] | null =>
  entriesOf(lockfile)?.filter((entry) => packageOf(entry) === name).map(([path, { version }]) => ({ path, version: version ?? '' })) ?? null;

/** Every package the lockfile installs, or null as above. */
export const namesOf = (lockfile: string): string[] | null => entriesOf(lockfile)?.flatMap((entry) => packageOf(entry) ?? []) ?? null;
