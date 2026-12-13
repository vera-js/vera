/**
 * **<vera-chip-group>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * A row of the author's own chips (`data-vera-chip`) made one tab stop, wired in place. Its items are each chip's own control,
 * at any depth: the button that removes it, or a filter chip's checkbox. A radio is not one: radios of one name already are one
 * tab stop, moved by the arrows, natively. Left and Right move (swapped right to left), Up and Down go to the nearest chip of the
 * line above or below where the row wraps, Home and End to the ends. Delete and Backspace on a remove button click it: removing is
 * the author's, by their own listener. When the chip that had focus goes, focus goes to the chip now in its place, else the one
 * before: only the group can tell, since the author's code removes a node and focus falls to the page's start.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, borrow } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { gridNext, rovingFocus } from '@verajs/hooks/roving-focus';
import { PROSE } from './diagnostics.js';
import { LOOK, SHEET } from './chip-group/sheet.js';

/** The tag and the element's options, handed to core's `define` by `register.ts`. */
export const options = { tag: 'vera-chip-group', ownsChildren: true } as const;

/** A chip's own control: the button that removes it, a link the chip is (a tag that goes to its page), or a filter chip's checkbox. */
const ITEM = '[data-vera-chip]>button,[data-vera-chip]>a[href],label[data-vera-chip]>input[type="checkbox"]';

export const setup = (host: HTMLElement) => {
  /** A server writes the markup only: keys and focus are the page's. */
  if (isServer()) return;

  /** Read afresh at each key, focus and change: a chip group holds tens of chips, and a query over them is cheap. One in a `hidden` subtree is none. */
  const items = (): Element[] => [...host.querySelectorAll(ITEM)].filter((item) => item.closest('[hidden]') === null);

  /** One effect, timed as layout so the sheet is in before the first paint. */
  effect(
    () => {
      adoptOwnSheet(host, SHEET, LOOK);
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
              console.warn(diagnostic('chip-group', `<${host.localName}>`, 'chip-group-no-label', __DEV__ && PROSE['chip-group-no-label']()));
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
    },
    { timing: 'layout' },
  );
};
