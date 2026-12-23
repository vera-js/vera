/**
 * **List View**: every block of the document as a tree in a `<nav>` the page gives, as Gutenberg's List View is: the top blocks, and one
 * level in for the blocks a container holds (a quote's paragraphs, a list's items). Drawn from the document, never read from the page.
 *
 * A row pressed chooses its block; Shift and a press chooses every block from the chosen row's to that one. The arrows, Home and End walk
 * the rows (one Tab stop); Enter or Space chooses; Alt+↑ and Alt+↓ move the row's block among its own, as the editor's own keys do. A row's
 * handle slid moves its block, into a container or among another list's items too, by the editor's own move: one transaction, one undo.
 *
 * A row is kept while its block is the same node, so typing in a block rewrites its row alone, and the chosen row and the Tab stop move by
 * two attribute writes each. The nav is given back as it was
 * found when the editor goes.
 */
import { Plugin, NodeSelection, Selection, TextSelection } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import type { Node as ProseNode } from 'prosemirror-model';
import { dropAt, moved } from '@vera-components/rich-text-editor/live';
import type { RichTextPlugin } from '../element.js';

/** `listView`'s options. */
export type ListViewOptions = {
  /** A block's name in its row, by node name: `{ paragraph: 'Text' }`. Ours are in English; a heading's is followed by its level. */
  names?: Record<string, string>;
};

const NAMES: Record<string, string> = {
  paragraph: 'Paragraph',
  heading: 'Heading',
  quote: 'Quote',
  bullet_list: 'Bulleted list',
  ordered_list: 'Numbered list',
  list_item: 'Item',
  code_block: 'Code',
  box: 'Group',
  held: 'HTML',
  horizontal_rule: 'Divider',
  image: 'Image',
};

const GRIP =
  '<svg width="10" height="15" viewBox="0 0 12 18" fill="currentColor" aria-hidden="true"><circle cx="3" cy="3" r="1.6"/><circle cx="9" cy="3" r="1.6"/><circle cx="3" cy="9" r="1.6"/><circle cx="9" cy="9" r="1.6"/><circle cx="3" cy="15" r="1.6"/><circle cx="9" cy="15" r="1.6"/></svg>';

/** One row: where its block is, the block, its level (1 or 2), and its place among its siblings. */
type Row = { pos: number; node: ProseNode; level: number; index: number; of: number };

/** The top blocks, and one level in for a container's blocks: a block that holds blocks rather than text. */
const rowsOf = (doc: ProseNode): Row[] => {
  const rows: Row[] = [];
  doc.forEach((node, at, index) => {
    rows.push({ pos: at, node, level: 1, index, of: doc.childCount });
    if (!node.isTextblock && !node.isAtom && node.childCount > 0 && node.firstChild?.isBlock === true)
      node.forEach((child, offset, i) => rows.push({ pos: at + 1 + offset, node: child, level: 2, index: i, of: node.childCount }));
  });
  return rows;
};

/** A row's words: the block's text, cut at 48 characters; empty for a block with none. */
const wordsOf = (node: ProseNode): string => {
  const text = (node.type.name === 'held' ? (node.attrs.words as string) : node.textContent).trim();
  return text.length > 48 ? `${text.slice(0, 47)}…` : text;
};

/** The List View of the editor it is given to, drawn into `nav`. */
export const listView = (nav: HTMLElement, { names = {} }: ListViewOptions = {}): RichTextPlugin => ({
  name: 'list-view',
  proseMirror: [
    new Plugin({
      view: (view: EditorView) => {
        const doc = nav.ownerDocument;
        const nameOf = (node: ProseNode): string => {
          const name = names[node.type.name] ?? NAMES[node.type.name] ?? node.type.name.replace(/_/g, ' ');
          return node.type.name === 'heading' ? `${name} ${node.attrs.level as number}` : name;
        };
        const tree = doc.createElement('ul');
        tree.setAttribute('role', 'tree');
        tree.setAttribute('aria-label', nav.getAttribute('aria-label') ?? 'Blocks');
        tree.setAttribute('data-vera-part', 'list-view-tree');
        const line = doc.createElement('div');
        line.setAttribute('data-vera-part', 'list-view-line');
        line.hidden = true;
        nav.setAttribute('data-vera-list-view', '');
        nav.append(tree, line);

        let rows: Row[] = [];
        let items: HTMLLIElement[] = [];
        let drawn: ProseNode | null = null;
        /** The chosen row's index, its element (the one with aria-selected="true"), and the row with the one Tab stop. */
        let chosen = -1;
        let selected: HTMLLIElement | null = null;
        let roving: HTMLLIElement | null = null;

        const itemOf = (row: Row, old: HTMLLIElement | undefined): HTMLLIElement => {
          const item = old ?? doc.createElement('li');
          if (old === undefined) {
            item.setAttribute('role', 'treeitem');
            item.setAttribute('data-vera-part', 'list-view-item');
            item.tabIndex = -1;
            item.setAttribute('aria-selected', 'false');
            const handle = doc.createElement('span');
            handle.setAttribute('data-vera-part', 'list-view-handle');
            handle.innerHTML = GRIP;
            item.append(handle, doc.createElement('b'), doc.createElement('span'));
          }
          const kind = nameOf(row.node);
          const words = /*@__NOINLINE__*/ wordsOf(row.node);
          (item.children[1] as HTMLElement).textContent = kind;
          (item.children[2] as HTMLElement).textContent = words;
          item.toggleAttribute('data-empty', words === '');
          item.setAttribute('aria-label', words === '' ? kind : `${kind}: ${words}`);
          item.setAttribute('aria-level', String(row.level));
          item.setAttribute('aria-setsize', String(row.of));
          item.setAttribute('aria-posinset', String(row.index + 1));
          item.style.setProperty('--level', String(row.level));
          return item;
        };

        /** The rows again, where the document changed: a row whose block is the same node keeps its element untouched. */
        const draw = (): void => {
          const { doc: now } = view.state;
          if (now === drawn) return;
          drawn = now;
          const before = rows;
          const had = items;
          const focused = tree.contains(doc.activeElement) ? had.indexOf(doc.activeElement as HTMLLIElement) : -1;
          rows = /*@__NOINLINE__*/ rowsOf(now);
          items = rows.map((row, i) => {
            const old = had[i];
            const same = before[i];
            return old !== undefined && same !== undefined && same.node === row.node && same.level === row.level && same.index === row.index && same.of === row.of
              ? old
              : itemOf(row, old);
          });
          for (let i = items.length; i < had.length; i++) had[i]?.remove();
          for (let i = 0; i < items.length; i++) if (tree.children[i] !== items[i]) tree.insertBefore(items[i] as Node, tree.children[i] ?? null);
          if (focused >= 0 && focused < items.length && doc.activeElement !== items[focused]) items[focused]?.focus();
        };

        /**
         * The chosen row: the innermost row whose block holds the selection's start; it alone has `aria-selected`. The rows are in position
         * order, a container's own between it and the next top block, so it is the last row at or before the start (a binary search), or
         * that row's container where the start is past it.
         */
        const mark = (): void => {
          const { from } = view.state.selection;
          let lo = 0;
          let hi = rows.length - 1;
          let at = -1;
          while (lo <= hi) {
            const mid = Math.floor((lo + hi) / 2);
            if ((rows[mid] as Row).pos <= from) {
              at = mid;
              lo = mid + 1;
            } else hi = mid - 1;
          }
          while (at >= 0 && from > (rows[at] as Row).pos + (rows[at] as Row).node.nodeSize) at = (rows[at] as Row).level === 1 ? -1 : at - 1;
          chosen = at;
          const item = items[at] ?? null;
          if (item !== selected) {
            if (selected?.isConnected === true) selected.setAttribute('aria-selected', 'false');
            item?.setAttribute('aria-selected', 'true');
            selected = item;
          }
          if (roving === null || !roving.isConnected) {
            roving = item ?? items[0] ?? null;
            if (roving !== null) roving.tabIndex = 0;
          }
        };

        const rove = (to: number): void => {
          const next = items[Math.max(0, Math.min(items.length - 1, to))];
          if (next === undefined) return;
          if (roving !== null) roving.tabIndex = -1;
          roving = next;
          next.tabIndex = 0;
          next.focus();
        };

        const choose = (i: number): void => {
          const row = rows[i];
          if (row === undefined) return;
          const { doc: now } = view.state;
          const selection = row.node.inlineContent
            ? Selection.near(now.resolve(row.pos + 1))
            : NodeSelection.isSelectable(row.node)
              ? NodeSelection.create(now, row.pos)
              : Selection.near(now.resolve(row.pos + 1));
          /** Focus first: ProseMirror scrolls to the selection only while its DOM selection is active. */
          view.focus();
          view.dispatch(view.state.tr.setSelection(selection).scrollIntoView());
        };

        /** Shift and a press: every block from the chosen row's to this one, among the same parent, as one selection across them. */
        const chooseTo = (i: number): boolean => {
          const a = rows[chosen];
          const b = rows[i];
          if (a === undefined || b === undefined || a === b || a.level !== b.level) return false;
          const { doc: now } = view.state;
          if (now.resolve(a.pos).parent !== now.resolve(b.pos).parent) return false;
          const [lo, hi] = a.pos < b.pos ? [a, b] : [b, a];
          view.focus();
          view.dispatch(view.state.tr.setSelection(TextSelection.between(now.resolve(lo.pos + 1), now.resolve(hi.pos + hi.node.nodeSize - 1))).scrollIntoView());
          return true;
        };

        /** The row's block put at `target` by the editor's own move; the moved block's row takes the focus. */
        const moveTo = (i: number, target: number): void => {
          const row = rows[i];
          if (row === undefined) return;
          const at = dropAt(view.state, row.pos, row.node, target);
          const tr = at === null ? null : moved(view.state, row.pos, at);
          if (tr === null) return;
          view.dispatch(tr);
          /** The selection is on the moved block, or in its text: its row is the selection's own, else the innermost one around it. */
          const { from, $from } = view.state.selection;
          for (let depth = $from.depth + 1; depth > 0; depth--) {
            const pos = depth > $from.depth ? from : $from.before(depth);
            const found = rows.findIndex((each) => each.pos === pos);
            if (found >= 0) return rove(found);
          }
        };

        const indexOf = (target: EventTarget | null): number => {
          const item = (target as Element | null)?.closest?.('[data-vera-part="list-view-item"]');
          return item === null || item === undefined ? -1 : items.indexOf(item as HTMLLIElement);
        };

        tree.addEventListener('click', (event) => {
          const i = indexOf(event.target);
          if (i < 0 || (event.target as Element).closest('[data-vera-part="list-view-handle"]') !== null) return;
          if (!(event.shiftKey && chooseTo(i))) choose(i);
        });

        tree.addEventListener('keydown', (event) => {
          const i = indexOf(event.target);
          if (i < 0) return;
          const row = rows[i] as Row;
          if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
            const $pos = view.state.doc.resolve(row.pos);
            const up = event.key === 'ArrowUp';
            const sibling = $pos.parent.maybeChild(row.index + (up ? -1 : 1));
            if (sibling !== null) moveTo(i, up ? row.pos - sibling.nodeSize : row.pos + row.node.nodeSize + sibling.nodeSize);
          } else if (event.key === 'ArrowDown') rove(i + 1);
          else if (event.key === 'ArrowUp') rove(i - 1);
          else if (event.key === 'Home') rove(0);
          else if (event.key === 'End') rove(items.length - 1);
          else if (event.key === 'Enter' || event.key === ' ') choose(i);
          else return;
          event.preventDefault();
        });

        /** A handle slid: the line shows where the block would go; it goes where the pointer lets go; Escape puts it back. */
        let held: { i: number; id: number; target: number | null } | null = null;
        const placeAt = (x: number, y: number): void => {
          if (held === null) return;
          const row = rows[held.i] as Row;
          const over = indexOf(doc.elementFromPoint(x, y));
          const under = rows[over];
          const item = items[over];
          held.target = null;
          if (under !== undefined && item !== undefined) {
            const box = item.getBoundingClientRect();
            const before = y < box.top + box.height / 2;
            held.target = dropAt(view.state, row.pos, row.node, before ? under.pos : under.pos + under.node.nodeSize);
            if (held.target !== null) {
              const own = nav.getBoundingClientRect();
              line.style.top = `${(before ? box.top : box.bottom) - own.top + nav.scrollTop - 1}px`;
              /** From the nav's start side: its right in a right-to-left nav. */
              line.style.insetInlineStart = `${getComputedStyle(nav).direction === 'rtl' ? own.right - box.right : box.left - own.left}px`;
              line.style.width = `${box.width}px`;
            }
          }
          line.hidden = held.target === null;
        };
        /** Escape wherever the focus is: the press on the handle leaves it where it was, often in the editor. */
        const onEscape = (event: KeyboardEvent): void => {
          if (event.key !== 'Escape') return;
          event.preventDefault();
          event.stopPropagation();
          letGo();
        };
        const letGo = (): void => {
          doc.removeEventListener('keydown', onEscape, true);
          held = null;
          line.hidden = true;
          nav.removeAttribute('data-moving');
        };
        tree.addEventListener('pointerdown', (event) => {
          const handle = (event.target as Element).closest('[data-vera-part="list-view-handle"]');
          const i = indexOf(event.target);
          if (handle === null || i < 0 || event.button !== 0) return;
          event.preventDefault();
          held = { i, id: event.pointerId, target: null };
          nav.setAttribute('data-moving', '');
          doc.addEventListener('keydown', onEscape, true);
          handle.setPointerCapture(event.pointerId);
        });
        tree.addEventListener('pointermove', (event) => {
          if (held !== null && event.pointerId === held.id) placeAt(event.clientX, event.clientY);
        });
        tree.addEventListener('pointerup', (event) => {
          if (held === null || event.pointerId !== held.id) return;
          const { i, target } = held;
          letGo();
          if (target !== null) moveTo(i, target);
        });
        tree.addEventListener('pointercancel', letGo);

        draw();
        mark();
        return {
          update: () => {
            /** A change while a row is held (another hand's step, the page's, a key) moves the rows under it: the hold ends, nothing moves. */
            if (held !== null && view.state.doc !== drawn) letGo();
            draw();
            mark();
          },
          destroy: () => {
            letGo();
            tree.remove();
            line.remove();
            nav.removeAttribute('data-vera-list-view');
            nav.removeAttribute('data-moving');
          },
        };
      },
    }),
  ],
});
