/**
 * **What the look styles a block by**, as decorations and never as attributes on the document's nodes: an attribute written on a node that
 * ProseMirror drew makes it draw that node again, and one written at each pointer move makes it do so without end.
 *
 * - `data-vera-block="selected"` on the node a node selection holds, `"hovered"` on the block under the pointer: the innermost that can leave
 *   its holder with the holder still whole (`movableAt`), so a list's item and a quote's paragraph are blocks of their own, and a quote's only
 *   paragraph is the quote. A list or a quote with one child is one
 *   block. Nothing marks the block the caret is in: the caret says so.
 * - `data-vera-part="placeholder"` and `data-placeholder` on the empty block: the textarea's own `placeholder` while the whole document is empty,
 *   else the prompt, on the empty block the caret is in while the editor has focus.
 */
import type { ResolvedPos } from 'prosemirror-model';
import { NodeSelection, Plugin, PluginKey } from 'prosemirror-state';
import type { EditorState, Transaction } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';
import type { EditorView } from 'prosemirror-view';

/** The block under the pointer, whether the editor has focus, and the block a drag has lifted. */
type Seen = { hovered: number | null; focused: boolean; lifted: number | null };
const key = new PluginKey<Seen>('vera-blocks');

/**
 * **The block a handle stands for** at `$pos` (inside a block): from the innermost outward, the first that can leave its holder with the holder
 * still whole, as Gutenberg's nested blocks are each a block. A list item's only paragraph cannot (an item starts with one), so it is the
 * item; a quote's only paragraph cannot, so it is the quote; a quote in a list's item, beside the item's paragraph, is the quote. A top-level
 * block always can.
 */
export const movableAt = ($pos: ResolvedPos): number => {
  for (let depth = $pos.depth; depth > 1; depth--) {
    const index = $pos.index(depth - 1);
    if ($pos.node(depth - 1).canReplace(index, index + 1)) return $pos.before(depth);
  }
  return $pos.before(1);
};

/** The start of the block at `pos` a handle stands for (`movableAt`). */
const blockAt = (state: EditorState, pos: number): number | null => {
  const { doc } = state;
  if (pos < 0 || pos > doc.content.size) return null;
  const $pos = doc.resolve(pos);
  if ($pos.depth > 0) return movableAt($pos);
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
      init: () => ({ hovered: null, focused: false, lifted: null }),
      apply: (tr: Transaction, seen: Seen, _before: EditorState, after: EditorState): Seen => {
        const told = tr.getMeta(key) as Partial<Seen> | undefined;
        let { hovered, focused, lifted } = seen;
        if (told !== undefined) ({ hovered = hovered, focused = focused, lifted = lifted } = told);
        else if (tr.docChanged) {
          /** Through the change, until the one who set it lets it go. */
          const across = (at: number | null): number | null => {
            if (at === null) return null;
            const mapped = tr.mapping.mapResult(at);
            /** A block's start maps to its start while it lives: a nested one is kept as itself, not climbed to its holder. */
            return mapped.deleted || after.doc.nodeAt(mapped.pos) === null ? null : mapped.pos;
          };
          hovered = across(hovered);
          lifted = across(lifted);
        }
        return hovered === seen.hovered && focused === seen.focused && lifted === seen.lifted ? seen : { hovered, focused, lifted };
      },
    },
    props: {
      decorations(state) {
        const seen = key.getState(state);
        const { selection, doc } = state;
        const found: Decoration[] = [];
        let selected: number | null = null;
        if (selection instanceof NodeSelection && selection.from !== seen?.lifted) {
          selected = selection.from;
          found.push(Decoration.node(selection.from, selection.to, { 'data-vera-block': 'selected' }));
        }
        /** The lifted block is that and nothing else while it is dragged. */
        const lifted = seen?.lifted ?? null;
        const liftedNode = lifted === null ? null : doc.nodeAt(lifted);
        if (lifted !== null && liftedNode !== null) found.push(Decoration.node(lifted, lifted + liftedNode.nodeSize, { 'data-vera-block': 'lifted' }));
        const hovered = seen?.hovered ?? null;
        if (hovered !== null && hovered !== selected && hovered !== lifted) {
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
          /** The text under the pointer where there is some, so a nested block is found from inside it; else the node it is over. */
          const hovered = at === null ? null : /*@__NOINLINE__*/ blockAt(view.state, at.inside >= 0 && view.state.doc.resolve(at.pos).depth === 0 ? at.inside : at.pos);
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

/** The block a drag has lifted, drawn as such, or null once it is let go. */
export const setLifted = (view: EditorView, lifted: number | null): void => view.dispatch(view.state.tr.setMeta(key, { lifted }));
