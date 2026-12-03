/** **The columns: the author's own lists, read where they are.** */
import { ownLabel } from '@verajs/components-utils';

const MARK = 'data-vera-kanban';

/** This board's lists in document order; a board inside a card has its own. */
export const columnsOf = (host: Element): HTMLElement[] =>
  [...host.querySelectorAll<HTMLElement>(':is(ul,ol)[data-column]')].filter((list) => list.closest(`[${MARK}]`) === host);

/** A list's cards: every `<li>` but the author's "no cards" row. */
export const cardsOf = (list: Element): Element[] => [...list.children].filter((child) => child.localName === 'li' && child.getAttribute('data-vera-part') !== 'empty');

/** The limit the author wrote, a whole number of cards, or null: "3.5" or "-1" is none, and a development warning says so. */
export const limitOf = (list: Element): number | null => {
  const limit = (list.getAttribute('data-limit') ?? '').trim();
  return /^\d+$/.test(limit) ? Number(limit) : null;
};
export const isOver = (list: Element): boolean => cardsOf(list).length > (limitOf(list) ?? Infinity);

/** The column's name: the list's own label, else that of what is around it in the board. */
export const columnName = (host: Element, list: Element): string => {
  for (let at: Element | null = list; at !== null && at !== host; at = at.parentElement) {
    /** Its own label only: a name from its content would be every card in it. */
    const name = ownLabel(at);
    if (name !== '') return name;
  }
  return '';
};
