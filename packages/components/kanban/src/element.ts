/**
 * **<vera-kanban>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The author's own headings and lists, side by side: with no script, and to a screen reader, they are lists under
 * headings. Moving a card is `@verajs/hooks/sortable`'s, with every column a list; the roles, the limits, the look, what is
 * said and the events are here.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, nameOf, words } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { announce } from '@verajs/hooks/announce';
import { sortable } from '@verajs/hooks/sortable';
import type { SortableMessage } from '@verajs/hooks/sortable';
import { PROSE } from './diagnostics.js';
import { cardsOf, columnName, columnsOf, isOver, limitOf } from './kanban/columns.js';
import { IMPORTANT, RULES, SHEET } from './kanban/sheet.js';
import type { KanbanChangeDetail } from './types.js';

/** The tag and the element's options, handed to core's `define` by `register.ts`. The columns in it are the author's. */
export const options = { tag: 'vera-kanban', ownsChildren: true } as const;

/** `{item}`, `{column}`, `{position}` and `{count}` are filled in; an empty attribute says nothing. */
const WORDS: Readonly<Record<SortableMessage, string>> = {
  lifted: '{item} lifted, {position} of {count} in {column}. The arrow keys move it, Space drops it, Escape puts it back.',
  moved: '{item}, {position} of {count} in {column}.',
  dropped: '{item} dropped, {position} of {count} in {column}.',
  canceled: '{item} put back, {position} of {count} in {column}.',
  refused: '{column} takes no cards. {item} put back.',
};
const OVER = '{column} is over its limit of {limit}.';

/** Development: what keeps the board from working, or from being heard. Each code is named literally at its call. */
const warn = (host: Element): void => {
  const subject = `<${host.localName}>`;
  const columns = columnsOf(host);
  if (columns.length === 0) console.warn(diagnostic('kanban', subject, 'kanban-no-column', __DEV__ && PROSE['kanban-no-column']()));
  else if (columns.some((list) => cardsOf(list).length > 0) && !columns.some((list) => list.querySelector('button[data-vera-part="handle"]') !== null))
    console.warn(diagnostic('kanban', subject, 'kanban-no-handle', __DEV__ && PROSE['kanban-no-handle']()));
  if (columns.some((list) => columnName(host, list) === '')) console.warn(diagnostic('kanban', subject, 'kanban-no-name', __DEV__ && PROSE['kanban-no-name']()));
  const odd = columns.find((list) => list.hasAttribute('data-limit') && limitOf(list) === null);
  if (odd !== undefined) console.warn(diagnostic('kanban', subject, 'kanban-bad-limit', __DEV__ && PROSE['kanban-bad-limit'](odd.getAttribute('data-limit') as string)));
};

export const setup = (host: HTMLElement) => {
  host.setAttribute('data-vera-kanban', '');
  if (isServer()) return;
  effect(() => adoptOwnSheet(host, SHEET, RULES, IMPORTANT), { timing: 'layout' });

  effect(() => {
    /** The host's own window, so a listener's `instanceof` reads its realm's classes. */
    const win = host.ownerDocument.defaultView as (Window & typeof globalThis) | null;
    if (win === null) return undefined;

    /** The lists served, and whether the `role` of each is ours. */
    const served = new Map<Element, boolean>();
    const giveBack = (list: Element): void => {
      if (served.get(list) === true && list.getAttribute('role') === 'list') list.removeAttribute('role');
      list.removeAttribute('data-vera-over');
      served.delete(list);
    };
    const refresh = (): void => {
      const columns = columnsOf(host);
      for (const list of [...served.keys()]) if (!columns.includes(list as HTMLElement)) giveBack(list);
      for (const list of columns) {
        /** WebKit drops a list's role where a sheet takes its bullets away, and ours does. An author's role stays. */
        if (!served.has(list)) {
          served.set(list, !list.hasAttribute('role'));
          if (served.get(list) === true) list.setAttribute('role', 'list');
        }
        list.toggleAttribute('data-vera-over', isOver(list));
      }
    };
    refresh();
    /** A framework may render the columns after the element, and cards at any time. */
    const observer = new win.MutationObserver(refresh);
    observer.observe(host, { childList: true, subtree: true, attributeFilter: ['data-column', 'data-limit'] });

    const release = sortable(host, {
      lists: () => columnsOf(host),
      takes: (list) => !list.hasAttribute('data-closed'),
      say: (message, item, control, place, count, list) => {
        const column = columnName(host, list);
        const text = words(host, `${message}-message`, WORDS[message], { item: nameOf(item, control), column, position: place + 1, count });
        if (text === '') return;
        const over = message === 'dropped' && isOver(list) ? words(host, 'over-message', OVER, { column, limit: limitOf(list) as number }) : '';
        /** One key: a burst of moves says its last. */
        announce(host, over === '' ? text : `${text} ${over}`, { key: 'vera-kanban' });
      },
      before: (detail: KanbanChangeDetail) => host.dispatchEvent(new win.CustomEvent('beforekanbanchange', { detail, bubbles: true, cancelable: true })),
      after: (detail: KanbanChangeDetail) => {
        /** Before the page hears it, so what it reads is in step. */
        refresh();
        host.dispatchEvent(new win.CustomEvent('kanbanchange', { detail, bubbles: true }));
      },
    });

    /** A task after connect, so a framework that fills the board after the element has run. */
    const warning = __DEV__ ? win.setTimeout(() => warn(host), 0) : 0;

    return () => {
      win.clearTimeout(warning);
      observer.disconnect();
      release();
      for (const list of [...served.keys()]) giveBack(list);
    };
  });
};
