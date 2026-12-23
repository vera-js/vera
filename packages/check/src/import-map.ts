/** Specifier → address, `null` where the map blocks it. */
type Names = Map<string, URL | null>;
/** A page's import maps, joined as the browser joins them. Scopes are kept longest first, the order they are asked in. */
export type ImportMap = { imports: Names; scopes: [prefix: string, names: Names][] };

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** An address: relative (`/`, `./`, `../`) or a whole URL, read with no base (`https:a` is a host). Any other is a bare name, and undefined here. */
const addressOf = (specifier: string, base: URL): URL | undefined =>
  URL.parse(specifier, /^(?:\/|\.\.?\/)/.test(specifier) ? base : undefined) ?? undefined;
/** The schemes whose addresses have folders, so the only ones a prefix may match: never a `data:` or a `blob:`. */
const FOLDERS = /^(?:https?|wss?|ftp|file):/;

/**
 * One table of names. An entry the browser drops with a console warning is `null`, as it is there: a value that is no
 * string or no address, or a prefix (`"a/"`) whose address does not end in a slash.
 */
const namesOf = (table: Record<string, unknown>, base: URL): Names => {
  const names: Names = new Map();
  for (const [key, value] of Object.entries(table)) {
    if (key === '') continue;
    const address = typeof value === 'string' ? addressOf(value, base) : undefined;
    names.set(addressOf(key, base)?.href ?? key, address && (!key.endsWith('/') || address.href.endsWith('/')) ? address : null);
  }
  return names;
};

/**
 * One `<script type="importmap">`'s text. **A map that does not parse is ignored whole**, so its error is thrown for the page
 * to be told: the JSON's own, or a table that is no object.
 */
export const readImportMap = (text: string, base: URL): ImportMap => {
  const map: unknown = JSON.parse(text);
  if (!isObject(map)) throw new TypeError('the map is not an object');
  const { imports = {}, scopes = {}, integrity = {} } = map;
  if (!isObject(imports)) throw new TypeError('`imports` is not an object');
  if (!isObject(scopes)) throw new TypeError('`scopes` is not an object');
  if (!isObject(integrity)) throw new TypeError('`integrity` is not an object');
  const read: ImportMap = { imports: namesOf(imports, base), scopes: [] };
  for (const [prefix, table] of Object.entries(scopes)) {
    if (!isObject(table)) throw new TypeError(`the scope \`${prefix}\` is not an object`);
    const at = URL.parse(prefix, base);
    if (at) read.scopes.push([at.href, namesOf(table, base)]);
  }
  read.scopes.sort(([a], [b]) => (a < b ? 1 : -1));
  return read;
};

/** Several maps as one: the first to name something keeps it, as in a browser that takes more than one. */
export const joined = (maps: ImportMap[]): ImportMap => {
  const all: ImportMap = { imports: new Map(), scopes: [] };
  const scopes = new Map<string, Names>();
  const add = (into: Names, from: Names) => { for (const [key, address] of from) if (!into.has(key)) into.set(key, address); };
  for (const map of maps) {
    add(all.imports, map.imports);
    for (const [prefix, names] of map.scopes) add(scopes.get(prefix) ?? scopes.set(prefix, new Map()).get(prefix)!, names);
  }
  all.scopes = [...scopes].sort(([a], [b]) => (a < b ? 1 : -1));
  return all;
};

/** The table's answer: the exact name, else the longest prefix. Undefined: the table does not name it. */
const matched = (specifier: string, names: Names, address?: URL): URL | null | undefined => {
  if (names.has(specifier)) return names.get(specifier);
  if (address && !FOLDERS.test(address.protocol)) return undefined;
  let best: string | undefined;
  for (const key of names.keys()) if (key.endsWith('/') && specifier.startsWith(key) && key.length > (best?.length ?? 0)) best = key;
  if (best === undefined) return undefined;
  const base = names.get(best);
  if (!base) return null;
  const found = URL.parse(specifier.slice(best.length), base);
  /** `a/../../x` may not climb out of the prefix. */
  return found?.href.startsWith(base.href) ? found : null;
};

/** Where a module at `from` finds `specifier`, or null where the browser throws: a bare name nothing maps, or a blocked one. */
export const resolveIn = (map: ImportMap, specifier: string, from: URL): URL | null => {
  const address = addressOf(specifier, from);
  const asked = address?.href ?? specifier;
  for (const [prefix, names] of map.scopes) {
    if (prefix !== from.href && !(prefix.endsWith('/') && from.href.startsWith(prefix))) continue;
    const found = matched(asked, names, address);
    if (found !== undefined) return found;
  }
  const found = matched(asked, map.imports, address);
  return found !== undefined ? found : (address ?? null);
};
