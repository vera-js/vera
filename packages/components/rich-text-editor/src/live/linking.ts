/**
 * **Links, where the user meets them.**
 *
 * An address pasted over chosen text links it, rather than taking its place, as Gutenberg, Google Docs and most editors do. The paste runs
 * the `link` command by its name, as a button's press does, so the page's `beforeformat` can refuse it and the address is held to the
 * command's own rules (http, https, mailto, tel). Anything else pasted is ProseMirror's.
 *
 * **The link card** is the page's: a `data-vera-part="link-card"` in the element, with an `<a data-vera-part="link-address">` and the page's
 * own buttons by command name (`link` with no value unlinks; `link-edit` chooses the whole link, for the page's address field). While the
 * caret is in a link and the editor or the card has the focus, the card floats under the link's end, as the floating toolbar does over a
 * selection (the same floater: the top layer, flipped by the look where there is no room), with the address in its anchor. A page without
 * the part pays one query.
 */
import { Plugin, TextSelection } from 'prosemirror-state';
import type { EditorState } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import { scrollerOf, shownOf } from '@verajs/components-utils';
import { linkAt } from './features.js';
import { floater, type Lend } from './floating.js';

/** One address and nothing else, with a scheme: a relative path pasted as text is text. */
const ADDRESS = /^(?:https?:\/\/|mailto:|tel:)\S+$/i;

export type LinkingOptions = {
  /** The element: where the page's card is, and what the floater listens on. */
  host: HTMLElement;
  /** A command by its name, as a button's press runs it: the page is asked first. */
  run: (name: string, value?: string) => boolean;
  /** The element's borrow helpers: the card's `hidden` and its anchor's address are the page's, given back. */
  lend: Lend;
};

/** The address as the card shows it: no scheme, no `www.`, no trailing slash. */
const shortOf = (href: string): string => href.replace(/^https?:\/\/(?:www\.)?/i, '').replace(/^mailto:|^tel:/i, '').replace(/\/$/, '');

export const linking = ({ host, run, lend }: LinkingOptions): Plugin =>
  new Plugin({
    props: {
      handlePaste: (view, event) => {
        const { selection } = view.state;
        if (selection.empty || !(selection instanceof TextSelection)) return false;
        const text = event.clipboardData?.getData('text/plain').trim() ?? '';
        if (!ADDRESS.test(text)) return false;
        /** Refused by the page, or an address the command will not take: nothing is pasted, the chosen text stays. */
        run('link', text);
        return true;
      },
    },
    view: (view: EditorView) => {
      const card = host.querySelector<HTMLElement>('[data-vera-part="link-card"]');
      if (card === null) return {};
      const doc = host.ownerDocument;
      const win = doc.defaultView as Window;
      const address = card.querySelector<HTMLAnchorElement>('[data-vera-part="link-address"]');
      const said = address?.textContent ?? '';
      const lent = lend.borrow();
      /** Shown and hidden by the floater from here on: the page's `hidden` kept it out of sight until the editor was live. */
      lent.write(card, 'hidden', null);
      /** The link's box, where the caret is in a link that is seen and the focus is in the editor or the card; else none. */
      const range = doc.createRange();
      const boxOf = (): { left: number; right: number; top: number; bottom: number } | null => {
        const found = linkAt(view.state);
        if (found === null || !(view.hasFocus() || card.contains(doc.activeElement))) return null;
        /**
         * The link's own line boxes, not its two ends: an English address in a right-to-left paragraph runs left to right inside its line,
         * so where its end is drawn says nothing of where the rest is (an anchor from the end to the line's start missed the link by its
         * width, on Chromium, Firefox and WebKit). The card goes under the lowest line, as wide as the link is there; its top is the link's.
         */
        const from = view.domAtPos(found.from);
        const to = view.domAtPos(found.to);
        range.setStart(from.node, from.offset);
        range.setEnd(to.node, to.offset);
        const lines = range.getClientRects();
        let box: { left: number; right: number; top: number; bottom: number } | null = null;
        let top = Infinity;
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          if (line.width === 0) continue;
          top = Math.min(top, line.top);
          if (box === null || line.top >= box.bottom) box = { left: line.left, right: line.right, top: line.top, bottom: line.bottom };
          else if (line.bottom > box.top) box = { left: Math.min(box.left, line.left), right: Math.max(box.right, line.right), top: box.top, bottom: Math.max(box.bottom, line.bottom) };
        }
        if (box === null) return null;
        box.top = top;
        const shown = shownOf(scrollerOf(view.dom, win), win);
        return box.bottom > shown.top && box.top < shown.bottom ? box : null;
      };
      const floats = floater(host, boxOf, lend);
      let href: string | null = null;
      /** Escape in the card: back to the text, the caret where it was; not where a control of the card's took it (a page's address list). */
      const onKey = (event: KeyboardEvent): void => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        view.focus();
      };
      card.addEventListener('keydown', onKey);
      /**
       * On a change of the text or the caret only. A focus change dispatches too (the editor marks its focus), and in that blur the focus
       * is nowhere yet: placed then, the card hid under a press moving to it. The floater follows focus itself, a frame later.
       */
      const update = (_: EditorView, before?: EditorState): void => {
        if (before !== undefined && before.doc === view.state.doc && before.selection.eq(view.state.selection)) return;
        const found = linkAt(view.state);
        if (found !== null && found.href !== href && address !== null) {
          href = found.href;
          lent.write(address, 'href', href);
          address.textContent = /*@__NOINLINE__*/ shortOf(href);
        }
        floats.set(card);
      };
      update(view);
      return {
        update,
        destroy: () => {
          card.removeEventListener('keydown', onKey);
          floats.release();
          if (address !== null) address.textContent = said;
          lent.giveBack();
        },
      };
    },
  });
