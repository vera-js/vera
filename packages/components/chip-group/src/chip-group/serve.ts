/** **One row of chips served**, the tag's or the page's own (`./plain`): its one tab stop, its keys, and the focus when a chip goes. */
import { borrow } from '@verajs/components-utils';
import { diagnostic, warnOnce } from '@verajs/shared-utils';
import { gridNext, rovingFocus } from '@verajs/hooks/roving-focus';
import { PROSE } from '../diagnostics.js';

/** A chip's own control: the button that removes it, a link the chip is (a tag that goes to its page), or a filter chip's checkbox. */
const ITEM = '[data-vera-chip]>button,[data-vera-chip]>a[href],label[data-vera-chip]>input[type="checkbox"]';

/** `subject` is how development names the host. */
export const serve = (host: HTMLElement, subject: string): (() => void) => {
  /** Read afresh at each key, focus and change: a chip group holds tens of chips, and a query over them is cheap. One in a `hidden` subtree is none. */
  const items = (): Element[] => [...host.querySelectorAll(ITEM)].filter((item) => item.closest('[hidden]') === null);

  const doc = host.ownerDocument;
  /** The host's own window: a connected element's document has one (no server runs this). */
  const win = doc.defaultView as Window & typeof globalThis;
  const lent = borrow();
  lent.write(host, 'data-vera-chip-group', '');
  if (!host.hasAttribute('role')) lent.write(host, 'role', 'toolbar');
  const roving = rovingFocus(host, { items, orientation: 'horizontal', next: gridNext });
  /** A task later, so a framework that names the host after it has run. */
  const naming = __DEV__
    ? win.setTimeout(() => {
        if (!host.hasAttribute('aria-label') && !host.hasAttribute('aria-labelledby'))
          console.warn(diagnostic('chip-group', subject, 'chip-group-no-label', __DEV__ && PROSE['chip-group-no-label']()));
        if (host.localName.includes('-')) warnOnce('chip-group', subject, 'chip-group-tag-goes', __DEV__ && PROSE['chip-group-tag-goes']());
      }, 0)
    : 0;

  /** The item that has focus, and where it stood: what takes its place when it goes. */
  let held: Element | null = null;
  let at = -1;
  let letting = 0;
  const onFocusin = (event: FocusEvent): void => {
    const list = items();
    const index = list.indexOf(event.target as Element);
    if (index < 0) return;
    held = event.target as Element;
    at = index;
  };
  /**
   * Focus that left for another node is gone from the group. Left for none it may be the held chip going (no engine says so on
   * removal), so the observer, which runs first, answers that; otherwise a task later it is a press on nothing, or another window.
   */
  const onFocusout = (event: FocusEvent): void => {
    const to = event.relatedTarget as Node | null;
    if (to !== null) {
      if (!host.contains(to)) held = null;
      return;
    }
    win.clearTimeout(letting);
    letting = win.setTimeout(() => {
      if (held !== null && held.isConnected && doc.activeElement !== held) held = null;
    }, 0);
  };
  /** Delete and Backspace click a remove button, as its own press would; one `aria-disabled` is not clicked. */
  const onKeydown = (event: KeyboardEvent): void => {
    if ((event.key !== 'Delete' && event.key !== 'Backspace') || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const item = event.target as HTMLElement;
    if (item.localName !== 'button' || !items().includes(item)) return;
    event.preventDefault();
    if (item.getAttribute('aria-disabled') !== 'true') item.click();
  };

  /** A chip added, removed or hidden: one tab stop again, and focus kept in the group where it was in the chip that went. */
  const watch = (): void => {
    roving.refresh();
    if (held === null) return;
    const list = items();
    const index = list.indexOf(held);
    if (index >= 0) {
      at = index;
      return;
    }
    const gone = held;
    held = null;
    /** Focus the page moved itself is the page's. A hidden one may hold it until the engine's next check. */
    const active = doc.activeElement;
    if (active !== null && active !== doc.body && active !== gone) return;
    /** The one now at its place, else the nearest after it that is enabled, else before. */
    const enabled = (i: number): boolean => i >= 0 && i < list.length && !(list[i] as HTMLButtonElement).disabled;
    let to = Math.min(at, list.length - 1);
    while (to < list.length && !enabled(to)) to++;
    if (to === list.length) for (to = Math.min(at, list.length) - 1; to >= 0 && !enabled(to); to--);
    if (enabled(to)) roving.focus(list[to] as Element);
  };
  const observer = new win.MutationObserver(watch);
  observer.observe(host, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'disabled'] });
  host.addEventListener('focusin', onFocusin);
  host.addEventListener('focusout', onFocusout);
  host.addEventListener('keydown', onKeydown);
  return () => {
    observer.disconnect();
    win.clearTimeout(letting);
    win.clearTimeout(naming);
    host.removeEventListener('focusin', onFocusin);
    host.removeEventListener('focusout', onFocusout);
    host.removeEventListener('keydown', onKeydown);
    roving.release();
    lent.giveBack();
  };
};
