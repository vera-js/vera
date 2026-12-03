/** **The columns: the author's own lists, read where they are.** */
import { flatText } from '@verajs/components-utils';

const MARK = 'data-vera-kanban';

/** This board's lists in document order; a board inside a card has its own. */
export const columnsOf = (host: Element): HTMLElement[] =>
  [...host.querySelectorAll<HTMLElement>(':is(ul,ol)[data-column]')].filter((list) => list.closest(`[${MARK}]`) === host);

/** A list's cards: every `<li>` but the author's "no cards" row. */
export const cardsOf = (list: Element): Element[] => [...list.children].filter((child) => child.localName === 'li' && child.getAttribute('data-vera-part') !== 'empty');

/** The limit the author wrote, or null. */
export const limitOf = (list: Element): number | null => {
  const limit = parseInt(list.getAttribute('data-limit') ?? '', 10);
  return Number.isNaN(limit) ? null : limit;
};
export const isOver = (list: Element): boolean => cardsOf(list).length > (limitOf(list) ?? Infinity);

const named = (element: Element): string => {
  const root = element.getRootNode() as Document | ShadowRoot;
  const ids = (element.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter((id) => id !== '');
  const text = flatText(ids.map((id) => root.getElementById(id)?.textContent ?? '').join(' '));
  return text !== '' ? text : flatText(element.getAttribute('aria-label') ?? '');
};
/** The column's name: the list's own label, else that of what is around it in the board. */
export const columnName = (host: Element, list: Element): string => {
  for (let at: Element | null = list; at !== null && at !== host; at = at.parentElement) {
    const name = named(at);
    if (name !== '') return name;
  }
  return '';
};
