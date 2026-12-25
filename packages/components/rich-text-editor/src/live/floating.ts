/**
 * **`toolbar="floating"`**: the author's toolbar in the top layer, where no scrolled pane clips it and no transformed ancestor moves it,
 * anchored to the selection's box so that the look's `flip-block` puts it below the selection, never on it. Shown only while the selection
 * is seen (`selectionBox` is null otherwise), so to the eye it is clipped as the text is. The look places it, by
 * `position-anchor: var(--_vera-rich-text-editor-anchor)`. Here, in the lazy entry, since it can only float on a live selection: a page
 * whose editor never loads pays nothing for it.
 */
import { isPopoverOpen, nextId, type borrow, type borrowStyle } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';

type Box = { left: number; right: number; top: number; bottom: number };
type Floating = { place: (box: Box | null) => void; release: () => void };
/** The element's own borrow helpers, handed in: this lazy bundle carries no second copy of them. */
export type Lend = { borrow: typeof borrow; borrowStyle: typeof borrowStyle };

/** Null where the engine has no popovers (it stays where the page put it), or the author made the toolbar a popover of their own. */
const floatingOf = (host: HTMLElement, toolbar: HTMLElement, lend: Lend): Floating | null => {
  if (typeof toolbar.showPopover !== 'function') return null;
  if (toolbar.hasAttribute('popover')) {
    const isTag = host.localName.includes('-');
    if (__DEV__) console.warn(diagnostic('rich-text-editor', isTag ? `<${host.localName}>` : '[data-vera-rich-text-editor]', 'rich-text-editor-own-popover', __DEV__ && PROSE['rich-text-editor-own-popover'](isTag ? 'toolbar' : 'data-vera-toolbar')));
    return null;
  }
  const lent = lend.borrow();
  const look = lend.borrowStyle(toolbar);
  lent.write(toolbar, 'popover', 'manual');
  /**
   * The anchor: a node of ours in the top layer on the selection's box. Not the shared stand-in: in the top layer no transformed ancestor
   * moves it, so it needs none of the stand-in's measuring, and the components that share that one carry nothing of this. Shown before the
   * toolbar, since one shown after its popup anchors nothing, on all three engines.
   */
  const name = `--${nextId('vera-rich-text-editor-')}`;
  const anchor = host.ownerDocument.createElement('span');
  anchor.setAttribute('aria-hidden', 'true');
  anchor.setAttribute('data-vera-part', 'selection-anchor');
  anchor.setAttribute('popover', 'manual');
  anchor.style.cssText = `position:fixed;inset:auto;margin:0;padding:0;border:0;min-width:0;min-height:0;overflow:hidden;background:none;pointer-events:none;anchor-name:${name}`;
  host.append(anchor);
  look.write('--_vera-rich-text-editor-anchor', name);
  /**
   * Closed, it is out of sight by our own word, not only the engine's: Playwright's WebKit 27 on Windows lays a closed popover out in the
   * flow, `display: block`, until the page's first `showPopover()`, so the selection was measured with the text a toolbar's height lower.
   */
  const hide = (): void => {
    if (isPopoverOpen(toolbar)) toolbar.hidePopover();
    if (isPopoverOpen(anchor)) anchor.hidePopover();
    look.write('display', 'none');
  };
  look.write('display', 'none');
  return {
    place: (box) => {
      if (box === null) {
        /** Gone to by Tab, it stays where it was: a focused toolbar that vanished would leave focus nowhere. */
        if (!toolbar.contains(toolbar.ownerDocument.activeElement)) hide();
        return;
      }
      const { style } = anchor;
      style.left = `${box.left}px`;
      style.top = `${box.top}px`;
      style.width = `${box.right - box.left}px`;
      style.height = `${box.bottom - box.top}px`;
      /** Open already, only the anchor moved. */
      if (isPopoverOpen(toolbar)) return;
      if (!isPopoverOpen(anchor)) anchor.showPopover();
      look.write('display', '');
      toolbar.showPopover();
    },
    release: () => {
      hide();
      anchor.remove();
      look.giveBack();
      lent.giveBack();
    },
  };
};

export type Floater = {
  /** The toolbar that floats now, or null for none: placed on the selection, or hidden. Another toolbar, or null, gives the last one back. */
  set: (toolbar: HTMLElement | null) => void;
  release: () => void;
};

export const floater = (host: HTMLElement, boxOf: () => Box | null, lend: Lend): Floater => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window;
  let on: HTMLElement | null = null;
  /** Asked once per toolbar: null is the answer "the author's popover, or no popovers", not "not yet". */
  let floating: Floating | null = null;
  let placing = 0;
  const place = (): void => {
    placing = 0;
    floating?.place(boxOf());
  };
  /**
   * A scroll or a zoom moves the selection on screen and not in the text, and focus coming and going dispatches no transaction: the toolbar
   * follows each in a frame. A pane's scroll does not bubble. A phone's keyboard and a pinch move the visual viewport without scrolling the
   * page, and what is seen of the text (`shownOf`) is that viewport: its `scroll` is followed as its `resize` is.
   */
  const onScroll = (): void => {
    if (placing === 0) placing = win.requestAnimationFrame(place);
  };
  const off = (): void => {
    if (floating !== null) {
      doc.removeEventListener('scroll', onScroll, { capture: true });
      win.visualViewport?.removeEventListener('resize', onScroll);
      win.visualViewport?.removeEventListener('scroll', onScroll);
      host.removeEventListener('focusin', onScroll);
      host.removeEventListener('focusout', onScroll);
      floating.release();
      floating = null;
    }
    win.cancelAnimationFrame(placing);
    placing = 0;
    on = null;
  };
  return {
    set: (toolbar) => {
      if (toolbar !== on) {
        off();
        on = toolbar;
        floating = toolbar === null ? null : /*@__NOINLINE__*/ floatingOf(host, toolbar, lend);
        if (floating !== null) {
          doc.addEventListener('scroll', onScroll, { passive: true, capture: true });
          win.visualViewport?.addEventListener('resize', onScroll);
          win.visualViewport?.addEventListener('scroll', onScroll);
          host.addEventListener('focusin', onScroll);
          host.addEventListener('focusout', onScroll);
        }
      }
      place();
    },
    release: off,
  };
};
