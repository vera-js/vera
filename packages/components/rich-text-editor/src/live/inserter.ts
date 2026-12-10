/**
 * **The `/` list**: a slash typed at the start of an empty paragraph opens a list of the blocks every plugin offers by its `insert`, the text
 * after the slash narrows it, and a choice takes the slash and its text away and runs the item's command, as a press on its button would.
 *
 * Focus stays in the editor, as it does in a combobox: the list is told to assistive tech by the editor's `aria-controls` and
 * `aria-activedescendant`, and the keys that move in it are taken only while it is open. The list is ours, a `[hidden]` box after the editor,
 * placed under the slash in the frame it is shown.
 */
import { Plugin, PluginKey, TextSelection } from 'prosemirror-state';
import type { EditorState, Transaction } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import { nextId, revealIn } from '@verajs/components-utils';
import type { RichTextInsert, RichTextPlugin } from '../element.js';
import type { Recent } from './recent.js';

/** Open: where the slash is, and which row is chosen. */
type Opened = { at: number; index: number } | null;
const key = new PluginKey<Opened>('vera-inserter');

export type Item = RichTextInsert & { group: string };

/** The first group of a bare `/` list. */
const RECENT = 'Recently used';
/** An item by what it does, so a block used last is found again in a list made anew. */
const keyOf = (item: Item): string => `${item.command}\u0000${item.value ?? ''}`;

/** The text typed after the slash, or null where the caret has left it. */
const queryOf = (state: EditorState, at: number): string | null => {
  const { $from, empty } = state.selection;
  if (!empty || $from.pos <= at || at < $from.start() || state.doc.textBetween(at, at + 1) !== '/') return null;
  return state.doc.textBetween(at + 1, $from.pos);
};

/** The items whose label or words begin with what is typed, at the start of a word. */
const matching = (items: readonly Item[], query: string): Item[] => {
  const asked = query.trim().toLowerCase();
  if (asked === '') return [...items];
  return items.filter(({ label, words = [] }) => [label, ...words].some((each) => each.toLowerCase().split(/\s+/).some((word) => word.startsWith(asked)) || each.toLowerCase().startsWith(asked)));
};

/** Where a slash opens the list: alone at the start of an empty paragraph at the top. */
const opensAt = (state: EditorState, from: number, to: number): boolean => {
  const { $from } = state.selection;
  return from === to && $from.depth === 1 && $from.parent.type.name === 'paragraph' && $from.parent.content.size === 0;
};

/**
 * **`insert`: the list opened by a command**, for a toolbar's button and the `+`: in the empty paragraph the caret is in, or in a new one after
 * the block it is in, a slash is written and the list opens at it, as if it was typed.
 */
export const inserting: RichTextPlugin = {
  name: 'inserting',
  commands: {
    insert: () => (state, dispatch) => {
      const paragraph = state.schema.nodes.paragraph;
      const { $from } = state.selection;
      const tr = state.tr;
      let at: number;
      if ($from.depth === 1 && $from.parent.type === paragraph && $from.parent.content.size === 0) {
        at = $from.pos;
        tr.insertText('/', at);
      } else {
        const after = $from.depth === 0 ? state.selection.to : $from.after(1);
        tr.insert(after, paragraph.create(null, state.schema.text('/')));
        at = after + 1;
      }
      dispatch?.(tr.setSelection(TextSelection.create(tr.doc, at + 1)).setMeta(key, { at, index: 0 }).scrollIntoView());
      return true;
    },
  },
};

export const inserter = (items: readonly Item[], run: (name: string, value?: string) => boolean, recent: Recent): Plugin<Opened> => {
  const listId = nextId('vera-rte-list-');
  /**
   * The bare list's first group, the blocks used last, made again only when they change: the same rows each draw, so an open list is not
   * redrawn by every keystroke.
   */
  let recentFor = '';
  let recentRows: Item[] = [];
  const firstRows = (): Item[] => {
    const keys = recent.keys();
    const said = keys.join('\n');
    if (said !== recentFor) {
      recentFor = said;
      recentRows = [];
      for (const key of keys) {
        const found = items.find((item) => keyOf(item) === key);
        if (found !== undefined) recentRows.push({ ...found, group: RECENT });
      }
    }
    return recentRows;
  };
  const shown = (state: EditorState): { opened: NonNullable<Opened>; rows: Item[]; query: string } | null => {
    const opened = key.getState(state) ?? null;
    if (opened === null) return null;
    const query = queryOf(state, opened.at);
    if (query === null) return null;
    const rows = query.trim() === '' ? [...firstRows(), ...items] : matching(items, query);
    return rows.length === 0 ? null : { opened, rows, query };
  };
  const choose = (view: EditorView, item: Item): void => {
    const opened = key.getState(view.state);
    if (opened === null || opened === undefined) return;
    /** The slash and its text go, as one step with the block it becomes. */
    view.dispatch(view.state.tr.delete(opened.at, view.state.selection.from).setMeta(key, null));
    /** Used only where it ran: a block the page refused is not one used. */
    if (run(item.command, item.value)) recent.use(keyOf(item));
    view.focus();
  };

  return new Plugin<Opened>({
    key,
    state: {
      init: () => null,
      apply: (tr: Transaction, opened: Opened, _before: EditorState, after: EditorState): Opened => {
        const told = tr.getMeta(key) as Opened | { index: number } | undefined;
        if (told === null) return null;
        if (told !== undefined && 'at' in told) return told;
        if (opened === null) return null;
        const at = tr.mapping.map(opened.at);
        if (queryOf(after, at) === null) return null;
        const index = told === undefined ? (tr.docChanged ? 0 : opened.index) : told.index;
        return { at, index };
      },
    },
    props: {
      handleTextInput: (view, from, to, text) => {
        if (text !== '/' || !opensAt(view.state, from, to) || items.length === 0) return false;
        view.dispatch(view.state.tr.insertText('/', from, to).setMeta(key, { at: from, index: 0 }));
        return true;
      },
      handleKeyDown: (view, event) => {
        const open = shown(view.state);
        if (open === null || event.altKey || event.ctrlKey || event.metaKey) return false;
        const { opened, rows } = open;
        const at = Math.min(opened.index, rows.length - 1);
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          const by = event.key === 'ArrowDown' ? 1 : -1;
          view.dispatch(view.state.tr.setMeta(key, { index: (at + by + rows.length) % rows.length }));
          return true;
        }
        if (event.key === 'Enter' || event.key === 'Tab') {
          choose(view, rows[at]);
          return true;
        }
        if (event.key === 'Escape') {
          /** The slash stays: it was typed. */
          view.dispatch(view.state.tr.setMeta(key, null));
          return true;
        }
        return false;
      },
      attributes: (state): Record<string, string> => {
        const open = shown(state);
        if (open === null) return {};
        return { 'aria-controls': listId, 'aria-activedescendant': `${listId}-${Math.min(open.opened.index, open.rows.length - 1)}` };
      },
    },
    view: (view) => {
      const doc = view.dom.ownerDocument;
      const list = doc.createElement('div');
      list.id = listId;
      list.hidden = true;
      list.setAttribute('role', 'listbox');
      list.setAttribute('aria-label', 'Blocks');
      list.setAttribute('data-vera-part', 'inserter-menu');
      let drawn: Item[] = [];
      /** A press picks and keeps focus where it is. */
      list.addEventListener('mousedown', (event) => event.preventDefault());
      list.addEventListener('click', (event) => {
        const row = (event.target as Element).closest('[role="option"]');
        const index = row === null ? -1 : Number(row.getAttribute('data-index'));
        if (index >= 0 && index < drawn.length) choose(view, drawn[index]);
      });
      const draw = (state: EditorState): void => {
        const open = shown(state);
        if (open === null) {
          list.hidden = true;
          drawn = [];
          return;
        }
        const { opened, rows, query } = open;
        const index = Math.min(opened.index, rows.length - 1);
        if (rows.length !== drawn.length || rows.some((row, at) => row !== drawn[at])) {
          drawn = rows;
          const nodes: HTMLElement[] = [];
          let group = '';
          for (const [at, row] of rows.entries()) {
            if (row.group !== group) {
              group = row.group;
              const label = doc.createElement('div');
              label.setAttribute('role', 'presentation');
              label.setAttribute('data-vera-part', 'inserter-group');
              label.textContent = group;
              nodes.push(label);
            }
            const option = doc.createElement('div');
            option.id = `${listId}-${at}`;
            option.setAttribute('role', 'option');
            option.setAttribute('data-index', String(at));
            option.setAttribute('data-vera-part', 'inserter-option');
            const title = option.appendChild(doc.createElement('span'));
            title.setAttribute('data-vera-part', 'inserter-label');
            title.textContent = row.label;
            if (row.description !== undefined) {
              const line = option.appendChild(doc.createElement('span'));
              line.setAttribute('data-vera-part', 'inserter-description');
              line.textContent = row.description;
            }
            nodes.push(option);
          }
          list.replaceChildren(...nodes);
        }
        for (const option of list.querySelectorAll('[role="option"]')) option.setAttribute('aria-selected', String(option.getAttribute('data-index') === String(index)));
        const wasHidden = list.hidden;
        /** The editor is put in the page after it is made: the list joins it at its first showing. */
        if (list.parentNode === null) view.dom.after(list);
        list.hidden = false;
        /** The look drops the descriptions once a query narrows the list. */
        list.toggleAttribute('data-query', query !== '');
        /** Under the slash, in the same frame it is shown: a hidden box has no size to place. */
        const { left, bottom } = view.coordsAtPos(opened.at);
        const box = (list.offsetParent ?? doc.documentElement).getBoundingClientRect();
        list.style.position = 'absolute';
        list.style.left = `${left - box.left}px`;
        list.style.top = `${bottom - box.top + 4}px`;
        const chosen = list.querySelector<HTMLElement>('[aria-selected="true"]');
        if (chosen !== null && !wasHidden) revealIn(list, chosen);
      };
      draw(view.state);
      return {
        update: (updated) => draw(updated.state),
        destroy: () => list.remove(),
      };
    },
  });
};
