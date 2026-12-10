/**
 * **What the look styles a block by**, as decorations and never as attributes on the document's nodes: an attribute written on a node that
 * ProseMirror drew makes it draw that node again, and one written at each pointer move makes it do so without end.
 *
 * - `data-vera-block="selected"` on the top-level node a node selection holds, `"hovered"` on the one under the pointer. A list or a quote is one
 *   block. Nothing marks the block the caret is in: the caret says so.
 * - `data-vera-part="placeholder"` and `data-placeholder` on the empty block: the textarea's own `placeholder` while the whole document is empty,
 *   else the prompt, on the empty block the caret is in while the editor has focus.
 */
import { NodeSelection, Plugin, PluginKey } from 'prosemirror-state';
import type { EditorState, Transaction } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';
import type { EditorView } from 'prosemirror-view';

type Seen = { hovered: number | null; focused: boolean };
const key = new PluginKey<Seen>('vera-blocks');

/** The start of the top-level node at `pos`. */
const topAt = (state: EditorState, pos: number): number | null => {
  const { doc } = state;
  if (pos < 0 || pos > doc.content.size) return null;
  const $pos = doc.resolve(pos);
  if ($pos.depth > 0) return $pos.before(1);
  /** Between two: the one after, as the pointer is on its first line. */
  return $pos.nodeAfter === null ? null : pos;
};

const isEmptyText = (state: EditorState): boolean => {
  const { doc } = state;
  if (doc.childCount !== 1) return false;
  const only = doc.firstChild;
  return only !== null && only.isTextblock && only.content.size === 0;
};

export type MarksOptions = {
  /** The textarea's placeholder, read at each draw. */
  placeholder: () => string;
  /** The prompt on an empty block, read at each draw. */
  prompt: () => string;
};

export const blockMarks = ({ placeholder, prompt }: MarksOptions): Plugin<Seen> => {
  const placed = (from: number, to: number, words: string): Decoration => Decoration.node(from, to, { 'data-vera-part': 'placeholder', 'data-placeholder': words });
  return new Plugin<Seen>({
    key,
    state: {
      init: () => ({ hovered: null, focused: false }),
      apply: (tr: Transaction, seen: Seen, _before: EditorState, after: EditorState): Seen => {
        const told = tr.getMeta(key) as Partial<Seen> | undefined;
        let { hovered, focused } = seen;
        if (told !== undefined) ({ hovered = hovered, focused = focused } = told);
        else if (hovered !== null && tr.docChanged) {
          const mapped = tr.mapping.mapResult(hovered);
          hovered = mapped.deleted ? null : topAt(after, mapped.pos);
        }
        return hovered === seen.hovered && focused === seen.focused ? seen : { hovered, focused };
      },
    },
    props: {
      decorations(state) {
        const seen = key.getState(state);
        const { selection, doc } = state;
        const found: Decoration[] = [];
        let selected: number | null = null;
        if (selection instanceof NodeSelection && selection.$from.depth === 0) {
          selected = selection.from;
          found.push(Decoration.node(selection.from, selection.to, { 'data-vera-block': 'selected' }));
        }
        const hovered = seen?.hovered ?? null;
        if (hovered !== null && hovered !== selected) {
          const node = doc.nodeAt(hovered);
          if (node !== null) found.push(Decoration.node(hovered, hovered + node.nodeSize, { 'data-vera-block': 'hovered' }));
        }
        if (isEmptyText(state)) {
          const words = placeholder() || (seen?.focused === true ? prompt() : '');
          if (words !== '') found.push(placed(0, doc.firstChild!.nodeSize, words));
        } else if (seen?.focused === true && selection.empty) {
          const { $from } = selection;
          if ($from.depth === 1 && $from.parent.isTextblock && $from.parent.content.size === 0 && $from.parent.type.name === 'paragraph') {
            const words = prompt();
            if (words !== '') found.push(placed($from.before(1), $from.after(1), words));
          }
        }
        return found.length === 0 ? null : DecorationSet.create(doc, found);
      },
      handleDOMEvents: {
        /** Told only where it moves to another block. */
        mousemove: (view: EditorView, event: MouseEvent) => {
          const at = view.posAtCoords({ left: event.clientX, top: event.clientY });
          const hovered = at === null ? null : topAt(view.state, at.inside >= 0 ? at.inside : at.pos);
          if (hovered !== key.getState(view.state)?.hovered) view.dispatch(view.state.tr.setMeta(key, { hovered }));
          return false;
        },
        focus: (view: EditorView) => {
          view.dispatch(view.state.tr.setMeta(key, { focused: true }));
          return false;
        },
        blur: (view: EditorView) => {
          view.dispatch(view.state.tr.setMeta(key, { focused: false }));
          return false;
        },
      },
    },
  });
};

/** Tells the plugin to draw again: a placeholder or a prompt was changed outside the document. */
export const redraw = (view: EditorView): void => view.dispatch(view.state.tr.setMeta(key, {}));

/** The start of the top-level block under the pointer, or null. */
export const hoveredOf = (state: EditorState): number | null => key.getState(state)?.hovered ?? null;
export const isFocused = (state: EditorState): boolean => key.getState(state)?.focused === true;

/**
 * The pointer has left the host, which holds the text and the gutter's tools. Not the editor's own `mouseleave`: on the way from a block to
 * its handle the pointer leaves the text, and the handle would go from under it.
 */
export const letGo = (view: EditorView): void => {
  if (hoveredOf(view.state) !== null) view.dispatch(view.state.tr.setMeta(key, { hovered: null }));
};
