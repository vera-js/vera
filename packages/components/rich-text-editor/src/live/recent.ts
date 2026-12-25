/**
 * **The blocks used last**, for the `/` list's first group, as Gutenberg's "Most used" and Notion's recent blocks: the last three made, newest
 * first, each editor its own.
 *
 * They last across visits only where the page names a place for the editor's durable preferences (`remember="notes"` on the element): then
 * they are kept in `localStorage` under `vera-rich-text-editor:notes`, as an object of preferences this list is one of, and read again each time
 * the list opens, so two editors given the same name share them. Without the name nothing is stored. Storage that is refused (a private
 * window, a sandboxed frame, a full quota) leaves the list to the visit.
 */

/** How many blocks the list remembers. */
const KEEP = 3;
const PREFIX = 'vera-rich-text-editor:';

/** The blocks used last, for the inserter. */
export type Recent = {
  /** The blocks used last, newest first, by their keys. */
  keys: () => readonly string[];
  /** `key` was used: it goes first. */
  use: (key: string) => void;
};

/** The stored preferences under `name`: an object, or an empty one where there is none or it is not one. */
const preferencesOf = (storage: Storage, name: string): Record<string, unknown> => {
  try {
    const saved: unknown = JSON.parse(storage.getItem(PREFIX + name) ?? 'null');
    return saved !== null && typeof saved === 'object' && !Array.isArray(saved) ? (saved as Record<string, unknown>) : {};
  } catch {
    return {};
  }
};

/** The blocks used last, kept for the visit, and under `remember()`'s name where the page gives one. */
export const recentOf = (win: Window | null, remember: () => string | null): Recent => {
  let own: readonly string[] = [];
  /** The page's storage where it is named and allowed; reading `localStorage` itself can throw. */
  const storageOf = (): { storage: Storage; name: string } | null => {
    const name = remember();
    if (name === null || name === '' || win === null) return null;
    try {
      return { storage: win.localStorage, name };
    } catch {
      return null;
    }
  };
  const keys = (): readonly string[] => {
    const kept = storageOf();
    if (kept === null) return own;
    const recent = preferencesOf(kept.storage, kept.name)['recent'];
    return Array.isArray(recent) ? recent.filter((key): key is string => typeof key === 'string').slice(0, KEEP) : own;
  };
  return {
    keys,
    use: (key) => {
      own = [key, ...keys().filter((each) => each !== key)].slice(0, KEEP);
      const kept = storageOf();
      if (kept === null) return;
      try {
        kept.storage.setItem(PREFIX + kept.name, JSON.stringify({ ...preferencesOf(kept.storage, kept.name), recent: own }));
      } catch {
        /** Refused (a full quota, a private window): the visit keeps them. */
      }
    },
  };
};
