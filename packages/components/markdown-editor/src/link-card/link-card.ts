/**
 * **A card for the link the caret is in**, for a plugin of `<vera-markdown-editor>`. The card is the page's: a `data-vera-part="link-card"` in the element, with an
 * `<a data-vera-part="link-address">` that opens the link, an `<input data-vera-part="link-input">` that changes its address, and buttons by command name. While the
 * caret is in a link and the editor or the card has the focus, it is in the top layer under the link, or over it where there is no room below.
 *
 * It is placed by its own numbers and not by the page's look: this editor has none.
 */
import type { EditorState, Extension } from '@codemirror/state';
import type { EditorView, PluginValue, ViewUpdate } from '@codemirror/view';
import type { SyntaxNode } from '@lezer/common';
import { borrow, borrowStyle, composing, isPopoverOpen, scrollerOf, shownOf } from '@verajs/components-utils';
import type { MarkdownPlugin } from '../element.js';
import { isOpenable } from '../markdown-editor/address.js';

/** The element, by the one method that is asked here. */
type Editor = HTMLElement & { format: (name: string, value?: string) => boolean };
type Link = { from: number; to: number; address: string };

/** Between the link and the card, and between the card and the window's edge. */
const GAP = 4;

/** An address as it is meant: with no angle brackets around it, and a backslash before a sign taken off. */
const read = (written: string): string => written.replace(/^<([^]*)>$/, '$1').replace(/\\([!-/:-@[-`{-~])/g, '$1');
const shortOf = (address: string): string => address.replace(/^https?:\/\/(?:www\.)?|^mailto:|^tel:/i, '').replace(/\/$/, '');

/** The link that holds the selection, from the editor's own reading; none where its address is written elsewhere in the text (`[words][1]`). */
const linkIn = (state: EditorState, inner: (at: number, side: -1 | 1) => SyntaxNode): Link | null => {
  const { from, to } = state.selection.main;
  for (const side of [1, -1] as const)
    for (let node: SyntaxNode | null = inner(from, side); node !== null; node = node.parent) {
      if (node.name !== 'Link' || node.from > from || node.to < to) continue;
      const address = node.getChild('URL');
      return address === null ? null : { from: node.from, to: node.to, address: read(state.sliceDoc(address.from, address.to)) };
    }
  return null;
};

/** The editor around a view: a tag of the page's own has the same methods. */
const editorOf = (view: EditorView): Editor | null => {
  for (let node = view.dom.parentElement; node !== null; node = node.parentElement) if (typeof (node as Partial<Editor>).format === 'function') return node as Editor;
  return null;
};

type LinkOf = (state: EditorState) => Link | null;
/** The card, wired: `later` places it anew in a frame, `release` gives back all that is the page's. */
const wired = (view: EditorView, linkOf: LinkOf, host: Editor, card: HTMLElement): { later: () => void; release: () => void } => {
  const doc = card.ownerDocument;
  const win = doc.defaultView as Window;
  const anchor = card.querySelector<HTMLAnchorElement>('[data-vera-part="link-address"]');
  const input = card.querySelector<HTMLInputElement>('[data-vera-part="link-input"]');
  const said = anchor?.textContent ?? '';
  const typed = input?.value ?? '';
  const lent = borrow();
  const look = borrowStyle(card);
  let shown: string | null = null;
  let frame = 0;

  const hide = (): void => {
    if (isPopoverOpen(card)) card.hidePopover();
    /** A page's own `display` on it would show it closed. */
    look.write('display', 'none');
  };
  const tell = (address: string): void => {
    if (address === shown) return;
    shown = address;
    if (anchor !== null) {
      /** One that would run something is shown, and does not open. */
      lent.write(anchor, 'href', isOpenable(address) ? address : null);
      anchor.textContent = shortOf(address);
    }
    if (input !== null) input.value = address;
  };
  const place = (): void => {
    frame = 0;
    const root = card.getRootNode() as Document | ShadowRoot;
    const link = view.hasFocus || card.contains(root.activeElement) ? linkOf(view.state) : null;
    const start = link && view.coordsAtPos(link.from, 1);
    const end = link && view.coordsAtPos(link.to, -1);
    const seen = shownOf(scrollerOf(view.scrollDOM, win), win);
    if (link === null || !start || !end || end.bottom <= seen.top || start.top >= seen.bottom) return hide();
    tell(link.address);
    look.write('display', '');
    if (!isPopoverOpen(card)) card.showPopover();
    const { width, height } = card.getBoundingClientRect();
    const right = win.getComputedStyle(view.contentDOM).direction === 'rtl';
    /** A link of several lines: the card is under its last one, from that line's own side. */
    const isOne = start.top < end.bottom && end.top < start.bottom;
    const text = view.contentDOM.getBoundingClientRect();
    const [left, edge] = isOne ? [Math.min(start.left, end.left), Math.max(start.right, end.right)] : [text.left, text.right];
    const most = doc.documentElement.clientWidth - width - GAP;
    const below = end.bottom + GAP;
    const isBelow = below + height <= seen.bottom || start.top - GAP - height < seen.top;
    look.write('left', `${Math.max(GAP, Math.min(right ? edge - width : left, most))}px`);
    look.write('top', `${isBelow ? below : start.top - GAP - height}px`);
  };
  const later = (): void => {
    if (frame === 0) frame = win.requestAnimationFrame(place);
  };

  const onKey = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || composing(event)) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (input !== null && shown !== null) input.value = shown;
      view.focus();
    } else if (event.key === 'Enter' && event.target === input) {
      /** Never the form's submit. */
      event.preventDefault();
      if (input!.value.trim() === shown) view.focus();
      else host.format('link', input!.value);
    }
  };
  lent.write(card, 'popover', 'manual');
  lent.write(card, 'hidden', null);
  for (const [name, value] of [['position', 'fixed'], ['inset', 'auto'], ['margin', '0']]) look.write(name, value);
  hide();
  card.addEventListener('keydown', onKey);
  host.addEventListener('focusin', later);
  host.addEventListener('focusout', later);
  /** A pane's scroll does not bubble, and a phone's keyboard moves what is seen with no scroll of the page. */
  doc.addEventListener('scroll', later, { passive: true, capture: true });
  win.addEventListener('resize', later);
  win.visualViewport?.addEventListener('resize', later);
  win.visualViewport?.addEventListener('scroll', later);
  later();
  const release = (): void => {
    win.cancelAnimationFrame(frame);
    card.removeEventListener('keydown', onKey);
    host.removeEventListener('focusin', later);
    host.removeEventListener('focusout', later);
    doc.removeEventListener('scroll', later, { capture: true });
    win.removeEventListener('resize', later);
    win.visualViewport?.removeEventListener('resize', later);
    win.visualViewport?.removeEventListener('scroll', later);
    hide();
    if (anchor !== null) anchor.textContent = said;
    if (input !== null) input.value = typed;
    look.giveBack();
    lent.giveBack();
  };
  return { later, release };
};

const cardOf = (view: EditorView, linkOf: LinkOf): PluginValue => {
  let card: ReturnType<typeof wired> | null = null;
  let isGone = false;
  /** The view is made before it is put in the page. */
  queueMicrotask(() => {
    const host = isGone ? null : editorOf(view);
    const found = host?.querySelector<HTMLElement>('[data-vera-part="link-card"]') ?? null;
    /** One that is a popover already is the page's to open. */
    if (host !== null && found !== null && typeof found.showPopover === 'function' && !found.hasAttribute('popover')) card = /*@__NOINLINE__*/ wired(view, linkOf, host, found);
  });
  return {
    update: ({ docChanged, selectionSet, focusChanged, geometryChanged }: ViewUpdate) => {
      if (docChanged || selectionSet || focusChanged || geometryChanged) card?.later();
    },
    destroy: () => {
      isGone = true;
      card?.release();
    },
  };
};

/** The plugin: `editor.plugins = [linkCard()]`, before the live editor loads. CodeMirror comes with the editor, not with this. */
export const linkCard = (): MarkdownPlugin => ({
  name: 'link-card',
  extensions: async (): Promise<Extension> => {
    const [{ ViewPlugin }, { syntaxTree }] = await Promise.all([import('@codemirror/view'), import('@codemirror/language')]);
    return ViewPlugin.define((view) => cardOf(view, (state) => linkIn(state, (at, side) => syntaxTree(state).resolveInner(at, side))));
  },
});
