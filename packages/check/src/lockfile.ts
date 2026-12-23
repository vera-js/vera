/** One installed copy of a package, by its folder. */
export type Copy = { path: string; version: string };

/**
 * **Every installed copy of `name`**, from the text of an npm `package-lock.json`, or null when it is not one this reads: npm 6
 * wrote no `packages`, and a file cut short is no JSON. A workspace's link is not a copy: it is the folder it points at, which
 * is listed under its own path and is the package itself, not an install of it. **An alias is a copy** (`"core-old":
 * "npm:@verajs/core@0.4"`): npm writes the real name into the entry when the folder's is another.
 */
export const copiesOf = (name: string, lockfile: string): Copy[] | null => {
  let packages: Record<string, { name?: string; version?: string; link?: boolean }> | undefined;
  try {
    packages = JSON.parse(lockfile)?.packages;
  } catch {
    return null;
  }
  if (typeof packages !== 'object' || packages === null) return null;
  return Object.entries(packages)
    .filter(([path, { link, name: real }]) => {
      const folder = /(?:^|\/)node_modules\/((?:@[^/]+\/)?[^/]+)$/.exec(path)?.[1];
      return !link && folder !== undefined && (real ?? folder) === name;
    })
    .map(([path, { version }]) => ({ path, version: version ?? '' }));
};
