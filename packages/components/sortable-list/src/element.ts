/**
 * **<vera-sortable-list>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's own `<ul>` or `<ol>`, put in order by its user. The moving is `@verajs/hooks/sortable`'s; the list's role, the
 * look, what is said and the events are here.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, nameOf, words } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { announce } from '@verajs/hooks/announce';
import { sortable } from '@verajs/hooks/sortable';
import type { SortableChange } from '@verajs/hooks/sortable';
import { PROSE } from './diagnostics.js';
import { IMPORTANT, RULES, SHEET } from './sortable-list/sheet.js';
import { WORDS } from './sortable-list/words.js';
import type { SortableChangeDetail } from './types.js';

/** The tag and the element's options, handed to core's `define` by `register.ts`. The list in it is the author's. */
export const options = { tag: 'vera-sortable-list', ownsChildren: true } as const;

const listOf = (host: Element): Element | null => host.querySelector(':scope > ul, :scope > ol');

/** Development: what keeps the list from working, or from being heard. Each code is named literally at its call. */
const warn = (host: Element): void => {
  const subject = '<vera-sortable-list>';
  const list = listOf(host);
  if (list === null) {
    console.warn(diagnostic('sortable-list', subject, 'sortable-list-no-list', __DEV__ && PROSE['sortable-list-no-list']()));
    return;
  }
  const controls = [...list.querySelectorAll('button:is([data-vera-part="handle"],[data-vera-part="earlier"],[data-vera-part="later"])')].filter(
    (control) => control.closest('[data-vera-sortable-list]') === host,
  );
  if (controls.length === 0 && list.querySelector(':scope > li') !== null)
    console.warn(diagnostic('sortable-list', subject, 'sortable-list-no-handle', __DEV__ && PROSE['sortable-list-no-handle']()));
  const nameless = controls.find(
    (control) => !control.getAttribute('aria-label') && !control.hasAttribute('aria-labelledby') && !control.getAttribute('title') && !control.textContent?.trim() && control.querySelector('[aria-label],[alt]') === null,
  );
  if (nameless !== undefined)
    console.warn(diagnostic('sortable-list', subject, 'sortable-list-no-name', __DEV__ && PROSE['sortable-list-no-name'](String(nameless.getAttribute('data-vera-part')))));
};

export const setup = (host: HTMLElement) => {
  host.setAttribute('data-vera-sortable-list', '');
  if (isServer()) return;
  effect(() => adoptOwnSheet(host, SHEET, RULES, IMPORTANT), { timing: 'layout' });

  effect(() => {
    const doc = host.ownerDocument;
    /** The host's own window, so a listener's `instanceof` reads its realm's classes. */
    const win = doc.defaultView as (Window & typeof globalThis) | null;
    if (win === null) return undefined;

    /** The list whose `role` is ours. */
    let marked: Element | null = null;
    const unmark = (): void => {
      if (marked?.getAttribute('role') === 'list') marked.removeAttribute('role');
      marked = null;
    };
    /** WebKit drops a list's role where a sheet takes its bullets away, and ours does. An author's role stays. */
    const mark = (): void => {
      const list = listOf(host);
      if (list === marked) return;
      unmark();
      if (list === null || list.localName !== 'ul' || list.hasAttribute('role')) return;
      list.setAttribute('role', 'list');
      marked = list;
    };
    mark();
    /** A framework may render the list after the element, or swap it. */
    const lists = new win.MutationObserver(mark);
    lists.observe(host, { childList: true });

    /** Development: said once. */
    let toldFlat = false;
    const detailOf = ({ item, from, to, reason }: SortableChange): SortableChangeDetail => ({ item, from: from.index, to: to.index, reason });
    const release = sortable(host, {
      lists: () => {
        const list = listOf(host);
        return list === null ? [] : [list];
      },
      say: (message, item, control, place, count) => {
        /** One list is always its own. */
        if (message === 'refused') return;
        /** One pass, so a name that itself holds "{count}" is said as it is; the numbers in the page's numerals, and `-one` and the rest for a language's forms. */
        const text = words(host, `${message}-message`, WORDS[`${message}-message`], { item: nameOf(item, control), position: place + 1, count });
        /** One key: a burst of moves says its last. */
        if (text !== '') announce(host, text, { key: 'vera-sortable-list' });
      },
      before: (change) => host.dispatchEvent(new win.CustomEvent('beforesortablechange', { detail: detailOf(change), bubbles: true, cancelable: true })),
      after: (change) => void host.dispatchEvent(new win.CustomEvent('sortablechange', { detail: detailOf(change), bubbles: true })),
      flat: () => {
        if (!__DEV__ || toldFlat) return;
        toldFlat = true;
        console.warn(diagnostic('sortable-list', '<vera-sortable-list>', 'sortable-list-not-vertical', __DEV__ && PROSE['sortable-list-not-vertical']()));
      },
    });

    /** A task after connect, so a framework that fills the list after the element has run. */
    const warning = __DEV__ ? win.setTimeout(() => warn(host), 0) : 0;

    return () => {
      win.clearTimeout(warning);
      lists.disconnect();
      release();
      unmark();
    };
  });
};
