/**
 * **The keys the editor answers, as a table to show**: for each command some plugin gives words (`labels`), its words and the keys that run
 * it. Made once from the same plugins the keymaps are made of, in the same order of asking (a later plugin's key first), so a key a page's
 * plugin takes from ours is shown as the page's command, never as the one it shadows. A command no plugin gives words is not shown: ours
 * that only the editor's own typing needs (Enter in a list, in code) have none.
 */
import { Plugin, PluginKey } from 'prosemirror-state';
import type { EditorState } from 'prosemirror-state';
import type { RichTextPlugin } from '../element.js';

/** One row of the table: a command's name, its words, and every key that runs it, in the order the plugins name them. */
export type KeyRow = { name: string; words: string; keys: string[] };

const KEYS = new PluginKey<readonly KeyRow[]>('vera-rich-text-editor-keys');

/** The table, kept in the editor's state for another entry (the shortcuts panel) to read by `./live`'s name. */
export const keyTable = (plugins: readonly RichTextPlugin[]): Plugin<readonly KeyRow[]> => {
  /** The command each key runs: the latest plugin to name the key, as the keymaps ask the later plugin first. */
  const runs = new Map<string, string>();
  for (const plugin of plugins) for (const [key, name] of Object.entries(plugin.keys ?? {})) runs.set(key, name);
  /** Words by command: a later plugin's words for a command are the ones shown. */
  const words = new Map<string, string>();
  for (const plugin of plugins) for (const [name, said] of Object.entries(plugin.labels ?? {})) words.set(name, said);
  const rows = new Map<string, KeyRow>();
  for (const [key, name] of runs) {
    const said = words.get(name);
    if (said === undefined) continue;
    const row = rows.get(name);
    if (row === undefined) rows.set(name, { name, words: said, keys: [key] });
    else row.keys.push(key);
  }
  const table: readonly KeyRow[] = [...rows.values()];
  return new Plugin({ key: KEYS, state: { init: () => table, apply: (_, kept) => kept } });
};

/** The keys the editor answers, by command, as the shortcuts panel shows them; empty for an editor without the table. */
export const keysOf = (state: EditorState): readonly KeyRow[] => KEYS.getState(state) ?? [];
