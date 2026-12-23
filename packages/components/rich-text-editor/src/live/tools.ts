/**
 * **The handle and the `+`**: two buttons of ours in the gutter beside a block, for the pointer. The handle selects the block (then a key moves
 * or deletes it) and drags it; the `+` opens the `/` list on a new paragraph after it, by the `insert` command. The keys do all of it without
 * them (Alt and an arrow, Escape, the `/`), so neither is in the Tab order.
 *
 * They follow the block the pointer is over, else the one the caret is in. The pointer leaving the editor for the gutter is not leaving the
 * block: the hovered block is let go only when the pointer leaves the host, which holds both, since a handle that went on the way to it could
 * never be pressed. Shown by taking `[hidden]` off and placed in the same frame: a hidden box has no size to place.
 */
import type { Node as ProseNode } from 'prosemirror-model';
import { NodeSelection, Plugin, Selection, TextSelection } from 'prosemirror-state';
import type { EditorState } from 'prosemirror-state';
import { scrollerOf, shownOf } from '@verajs/components-utils';
import { dropAt, moved } from './features.js';
import { hoveredOf, isFocused, letGo, movableAt, setLifted } from './marks.js';

/**
 * The start of the block the tools are for: the hovered one, else, while the editor has focus, the node a node selection holds or the block
 * the caret is in (the innermost that can leave its holder whole: `movableAt`), or null.
 */
const blockOf = (state: EditorState): number | null => {
  const hovered = hoveredOf(state);
  if (hovered !== null) return hovered;
  if (!isFocused(state)) return null;
  const { selection } = state;
  if (selection instanceof NodeSelection) return selection.from;
  return selection.$from.depth > 0 ? movableAt(selection.$from) : null;
};

/** By its structure, not by a class: a node adopted from another document keeps its own realm's prototype. */
const isElement = (node: Node | null | undefined): node is HTMLElement => node?.nodeType === 1;

/** How near the seen edge, in pixels, a dragged block scrolls the page. */
const EDGE = 56;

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
        /** Absolute from the start, at offsets of 0, so its first placement can read where offsets count from. */
        made.style.position = 'absolute';
        made.style.top = '0px';
        made.style.left = '0px';
        made.setAttribute('aria-label', label);
        made.setAttribute('data-vera-part', part);
        /** A press keeps focus, and the selection, in the editor. */
        made.addEventListener('mousedown', (event) => event.preventDefault());
        return made;
      };
      const handle = button('handle', 'Select block');
      const plus = button('inserter', 'Add block');
      let at: number | null = null;

      /**
       * A press chooses the block; with Shift, every top block from the ones already chosen to this one, as one selection across them, as
       * Gutenberg's Shift and a press does: what Turn into, the list buttons, a move and a delete then take whole.
       */
      handle.addEventListener('click', (event) => {
        if (at === null) return;
        const { doc, selection } = view.state;
        const block = doc.nodeAt(at);
        if (event.shiftKey && block !== null && isFocused(view.state)) {
          const { $from, $to } = selection;
          const from = Math.min($from.depth > 0 ? $from.before(1) : selection.from, at);
          const to = Math.max($to.depth > 0 ? $to.after(1) : selection.to, at + block.nodeSize);
          view.dispatch(view.state.tr.setSelection(TextSelection.between(doc.resolve(from + 1), doc.resolve(to - 1))));
        } else view.dispatch(view.state.tr.setSelection(NodeSelection.create(doc, at)));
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
      /**
       * The handle drags its block by the pointer, for a mouse, a pen and a finger alike: the platform's drag and drop is mostly missing on
       * touch screens. Pressed and slid past a few pixels it lifts the block; a line shows where it would go, where the schema takes it (into
       * a note, among another list's items); let go, it moves there in one step. Escape puts it back. Only the handle takes the finger from
       * the page's scrolling.
       */
      handle.style.touchAction = 'none';
      const line = doc.createElement('div');
      line.hidden = true;
      line.setAttribute('data-vera-part', 'drop-line');
      line.setAttribute('aria-hidden', 'true');
      let pressed: { x: number; y: number; id: number } | null = null;
      let lift: { from: number; node: ProseNode; target: number | null } | null = null;
      let slid = false;
      /** The pointer's last place while a block is lifted, and the frame that scrolls the page at an edge. */
      let last: { x: number; y: number } | null = null;
      let scrolling = 0;
      /** The pane that scrolls at its edges during this drag, or null for the page. */
      let pane: Element | null = null;
      /** From a view update, the mark is let go after it: a transaction is not dispatched inside another's update. */
      const stop = (later = false): void => {
        if (lift !== null) {
          /** The change that ended the drag may also have taken the editor down: a page answering its input by removing it. */
          if (later) win.queueMicrotask(() => view.isDestroyed || setLifted(view, null));
          else setLifted(view, null);
        }
        lift = null;
        last = null;
        pane = null;
        line.hidden = true;
        win.cancelAnimationFrame(scrolling);
        scrolling = 0;
      };
      /**
       * Near the top or the bottom of what is seen, the pane the editor is in scrolls, or the page, faster the nearer, so a block can go
       * where the screen does not yet show: on a long page and on a phone that is most of it. Each frame then finds the place under the
       * pointer again.
       */
      const edgeScroll = (): void => {
        scrolling = 0;
        if (lift === null || last === null) return;
        const shown = shownOf(pane, win);
        const top = shown.top + EDGE;
        const bottom = shown.bottom - EDGE;
        const by = last.y < top ? -Math.ceil((top - last.y) / 4) : last.y > bottom ? Math.ceil((last.y - bottom) / 4) : 0;
        if (by === 0) return;
        /**
         * A pane at its end hands on to the page, as a wheel does. At once, whatever the page's scroll-behavior: a smooth scroll has not moved
         * yet when it is read below. Nothing left to scroll, the frames stop until the pointer moves again.
         */
        const scroller = pane !== null && (by < 0 ? pane.scrollTop > 0 : pane.scrollTop + pane.clientHeight < pane.scrollHeight) ? pane : null;
        const was = scroller === null ? win.scrollY : scroller.scrollTop;
        (scroller ?? win).scrollBy({ top: by, behavior: 'instant' });
        if ((scroller === null ? win.scrollY : scroller.scrollTop) === was) return;
        follow(last.x, last.y);
      };
      const follow = (x: number, y: number): void => {
        if (lift === null) return;
        last = { x, y };
        if (scrolling === 0) scrolling = win.requestAnimationFrame(edgeScroll);
        const box = view.dom.getBoundingClientRect();
        const found = view.posAtCoords({ left: Math.max(box.left + 4, Math.min(x, box.right - 4)), top: Math.max(box.top + 1, Math.min(y, box.bottom - 1)) });
        lift.target = found === null ? null : dropAt(view.state, lift.from, lift.node, found.pos);
        if (lift.target === null) {
          line.hidden = true;
          return;
        }
        /** Between the blocks on either side, as wide as the place it goes into. */
        const $pos = view.state.doc.resolve(lift.target);
        const rectOf = (pos: number): DOMRect | null => {
          const dom = view.nodeDOM(pos);
          return isElement(dom) ? dom.getBoundingClientRect() : null;
        };
        const before = $pos.nodeBefore === null ? null : rectOf(lift.target - $pos.nodeBefore.nodeSize);
        const after = $pos.nodeAfter === null ? null : rectOf(lift.target);
        const edge = after ?? before;
        if (edge === null) {
          line.hidden = true;
          return;
        }
        line.hidden = false;
        const y0 = before !== null && after !== null ? (before.bottom + after.top) / 2 : after !== null ? after.top - 4 : (before?.bottom ?? 0) + 4;
        const parent = (line.offsetParent ?? doc.documentElement).getBoundingClientRect();
        line.style.position = 'absolute';
        line.style.left = `${edge.left - parent.left}px`;
        line.style.top = `${y0 - parent.top}px`;
        line.style.width = `${edge.width}px`;
      };
      handle.addEventListener('pointerdown', (event) => {
        if (event.button !== 0 || at === null) return;
        pressed = { x: event.clientX, y: event.clientY, id: event.pointerId };
        handle.setPointerCapture(event.pointerId);
      });
      handle.addEventListener('pointermove', (event) => {
        if (pressed === null || event.pointerId !== pressed.id) return;
        if (lift === null) {
          const node = at === null ? null : view.state.doc.nodeAt(at);
          if (at === null || node === null || Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) < 6) return;
          lift = { from: at, node, target: null };
          /** Once per drag: a call, not pasted into the pointer handler. */
          pane = /*@__NOINLINE__*/ scrollerOf(view.dom, win);
          setLifted(view, at);
        }
        follow(event.clientX, event.clientY);
      });
      handle.addEventListener('pointerup', (event) => {
        if (pressed === null || event.pointerId !== pressed.id) return;
        pressed = null;
        if (lift === null) return;
        slid = true;
        const { from, target } = lift;
        stop();
        const tr = target === null ? null : moved(view.state, from, target);
        if (tr !== null) view.dispatch(tr);
        view.focus();
      });
      handle.addEventListener('pointercancel', () => {
        pressed = null;
        stop();
      });
      /** A slide is not a press: the block is not selected by it. */
      handle.addEventListener(
        'click',
        (event) => {
          if (!slid) return;
          slid = false;
          event.stopImmediatePropagation();
        },
        true,
      );
      const onKey = (event: KeyboardEvent): void => {
        if (event.key === 'Escape' && lift !== null) {
          pressed = null;
          stop();
        }
      };
      doc.addEventListener('keydown', onKey);
      /** A wheel's scroll mid-drag moves what is under the pointer: the page's, or a pane's, which does not bubble, so heard on the way down. */
      const onScroll = (): void => {
        if (last !== null) follow(last.x, last.y);
      };
      doc.addEventListener('scroll', onScroll, { passive: true, capture: true });

      const place = (state: EditorState): void => {
        at = view.editable ? blockOf(state) : null;
        const block = at === null ? null : view.nodeDOM(at);
        if (!isElement(block)) {
          handle.hidden = true;
          plus.hidden = true;
          return;
        }
        /** The editor is put in the page after it is made: the buttons join it at their first showing. */
        if (handle.parentNode === null) view.dom.after(handle, plus, line);
        handle.hidden = false;
        plus.hidden = false;
        /**
         * Centered on the block's first line, in the gutter on the element's start side: its right in a right-to-left page. The
         * element's direction, not the text's: the room is reserved on the element's start side, and the text's own is `dir="auto"`
         * unless the field names one, so Latin text in a right-to-left page still has its gutter on the right; a right-to-left
         * paragraph in a left-to-right page keeps the left one, and the handle does not change sides as the caret moves between blocks.
         */
        const { top, left, right, height: whole } = block.getBoundingClientRect();
        const firstLine = Number.parseFloat(win.getComputedStyle(block).lineHeight) || whole;
        const rtl = win.getComputedStyle(host).direction === 'rtl';
        for (const [made, step] of [[handle, 1], [plus, 2]] as const) {
          /**
           * Where the box is now, less the offsets it was given, is where offsets count from: whatever its containing block is (the
           * offset parent is <body> for a static element, though an absolute box counts from the page), its margins included.
           */
          const { top: nowTop, left: nowLeft, width, height } = made.getBoundingClientRect();
          const originTop = nowTop - Number.parseFloat(made.style.top);
          const originLeft = nowLeft - Number.parseFloat(made.style.left);
          made.style.top = `${top - originTop + (firstLine - height) / 2}px`;
          made.style.left = `${(rtl ? right + 2 + (step - 1) * (width + 2) : left - step * (width + 2)) - originLeft}px`;
        }
      };
      const onLeave = (): void => letGo(view);
      host.addEventListener('pointerleave', onLeave);
      place(view.state);
      return {
        /**
         * A document changed by anything else mid-drag (the page's own step, a collaborator's, a key) leaves the lifted block's place stale:
         * the drag ends, and nothing is moved.
         */
        update: (updated, before) => {
          if (lift !== null && updated.state.doc !== before.doc) stop(true);
          place(updated.state);
        },
        destroy: () => {
          host.removeEventListener('pointerleave', onLeave);
          doc.removeEventListener('keydown', onKey);
          doc.removeEventListener('scroll', onScroll, { capture: true });
          win.cancelAnimationFrame(scrolling);
          line.remove();
          handle.remove();
          plus.remove();
        },
      };
    },
  });
