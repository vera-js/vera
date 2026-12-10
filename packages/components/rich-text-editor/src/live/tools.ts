/**
 * **The handle and the `+`**: two buttons of ours in the gutter beside a block, for the pointer. The handle selects the block (then a key moves
 * or deletes it) and drags it; the `+` opens the `/` list on a new paragraph after it, by the `insert` command. The keys do all of it without
 * them (Alt and an arrow, Escape, the `/`), so neither is in the Tab order.
 *
 * They follow the block the pointer is over, else the one the caret is in. The pointer leaving the editor for the gutter is not leaving the
 * block: the hovered block is let go only when the pointer leaves the host, which holds both, since a handle that went on the way to it could
 * never be pressed. Shown by taking `[hidden]` off and placed in the same frame: a hidden box has no size to place.
 */
import { NodeSelection, Plugin, Selection } from 'prosemirror-state';
import type { EditorState } from 'prosemirror-state';
import { hoveredOf, isFocused, letGo } from './marks.js';

/** The start of the top-level block the tools are for: the hovered one, else the selection's while the editor has focus, or null. */
const blockOf = (state: EditorState): number | null => {
  const hovered = hoveredOf(state);
  if (hovered !== null) return hovered;
  if (!isFocused(state)) return null;
  const { selection } = state;
  if (selection.$from.depth > 0) return selection.$from.before(1);
  return selection instanceof NodeSelection ? selection.from : null;
};

export type ToolsOptions = {
  /** Where the pointer is let go: the host, which it leaves only when it leaves both the text and the gutter. */
  host: HTMLElement;
  /** A command by its name, as a button's press runs it. */
  run: (name: string, value?: string) => boolean;
};

export const tools = ({ host, run }: ToolsOptions): Plugin =>
  new Plugin({
    view: (view) => {
      const doc = view.dom.ownerDocument;
      const win = doc.defaultView as Window & typeof globalThis;
      const button = (part: string, label: string): HTMLButtonElement => {
        const made = doc.createElement('button');
        made.type = 'button';
        made.tabIndex = -1;
        made.hidden = true;
        made.setAttribute('aria-label', label);
        made.setAttribute('data-vera-part', part);
        /** A press keeps focus, and the selection, in the editor. */
        made.addEventListener('mousedown', (event) => event.preventDefault());
        return made;
      };
      const handle = button('handle', 'Select block');
      const plus = button('inserter', 'Add block');
      let at: number | null = null;

      handle.addEventListener('click', () => {
        if (at === null) return;
        view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, at)));
        view.focus();
      });
      plus.addEventListener('click', () => {
        const node = at === null ? null : view.state.doc.nodeAt(at);
        if (at === null || node === null) return;
        /** The caret at the block's end, so `insert` makes its paragraph after it. */
        view.dispatch(view.state.tr.setSelection(Selection.near(view.state.doc.resolve(at + node.nodeSize), -1)));
        run('insert');
        view.focus();
      });
      /** The handle drags its block, by ProseMirror's own drop: a node selection's slice, moved. */
      handle.draggable = true;
      handle.addEventListener('dragstart', (event) => {
        if (at === null || event.dataTransfer === null) return;
        const selection = NodeSelection.create(view.state.doc, at);
        view.dispatch(view.state.tr.setSelection(selection));
        const slice = selection.content();
        const { dom, text } = view.serializeForClipboard(slice);
        event.dataTransfer.clearData();
        event.dataTransfer.setData('text/html', dom.innerHTML);
        event.dataTransfer.setData('text/plain', text);
        event.dataTransfer.effectAllowed = 'copyMove';
        event.dataTransfer.setDragImage(view.nodeDOM(at) as Element, 0, 0);
        view.dragging = { slice, move: true };
      });

      const place = (state: EditorState): void => {
        at = view.editable ? blockOf(state) : null;
        const block = at === null ? null : view.nodeDOM(at);
        if (!(block instanceof win.HTMLElement)) {
          handle.hidden = true;
          plus.hidden = true;
          return;
        }
        /** The editor is put in the page after it is made: the buttons join it at their first showing. */
        if (handle.parentNode === null) view.dom.after(handle, plus);
        handle.hidden = false;
        plus.hidden = false;
        /** Centred on the block's first line, in the gutter before it. */
        const box = (handle.offsetParent ?? doc.documentElement).getBoundingClientRect();
        const { top, left, height: whole } = block.getBoundingClientRect();
        const line = Number.parseFloat(win.getComputedStyle(block).lineHeight) || whole;
        for (const [made, step] of [[handle, 1], [plus, 2]] as const) {
          const { width, height } = made.getBoundingClientRect();
          made.style.position = 'absolute';
          made.style.top = `${top - box.top + (line - height) / 2}px`;
          made.style.left = `${left - box.left - step * (width + 2)}px`;
        }
      };
      const onLeave = (): void => letGo(view);
      host.addEventListener('pointerleave', onLeave);
      place(view.state);
      return {
        update: (updated) => place(updated.state),
        destroy: () => {
          host.removeEventListener('pointerleave', onLeave);
          handle.remove();
          plus.remove();
        },
      };
    },
  });
