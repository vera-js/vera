/**
 * **A list of suggestions that a text field opens and keeps focus from** (combobox, mention-input): one row as data and as a
 * node, where a key moves to, and the rules both lists have. What opens it, and what a choice writes, is each component's.
 */
import { scrollWhole } from './scroll-whole.js';
import { ACCENT, BORDER, FG, FG_MUTED, HOVER, RADIUS, SHADOW, SURFACE } from './tokens.js';

/** One suggestion. */
export type Suggestion = {
  value: string;
  label: string;
  disabled: boolean;
  /** The value and the label, folded, with a line break between: a typed text holds none, so it never matches across. */
  text: string;
  /** The author's own `<option>` or row: the newest one, where the page wrote an equal one again. */
  source: HTMLElement;
  /** What is shown for it: the author's own row, or ours, made when it is first drawn. */
  node: HTMLElement | null;
};

/** The place after a move of `by` among `count` rows, wrapping through the input itself, which is -1. */
export const placeAfter = (at: number, by: 1 | -1, count: number): number => ((at + 1 + by + count + 1) % (count + 1)) - 1;

/**
 * Sets an attribute whatever it held, and answers how to put it back. One that holds something else by then is the page's: an
 * attribute changed while served is at its first value again once the list is closed.
 */
export const putAttribute = (node: Element, name: string, value: string): (() => void) => {
  const before = node.getAttribute(name);
  node.setAttribute(name, value);
  return () => {
    if (node.getAttribute(name) !== value) return;
    if (before === null) node.removeAttribute(name);
    else node.setAttribute(name, before);
  };
};
/** Sets an attribute the author did not write, and answers how to take it off again. */
export const giveAttribute = (node: Element, name: string, value: string): (() => void) => (node.hasAttribute(name) ? () => {} : putAttribute(node, name, value));

/** Scrolls the list alone: `scrollIntoView` would move the page too. */
export const revealIn = (list: HTMLElement, node: HTMLElement): void => {
  const row = node.getBoundingClientRect();
  const top = list.getBoundingClientRect().top + list.clientTop;
  const under = row.bottom - (top + list.clientHeight);
  /*@__NOINLINE__*/ scrollWhole(list, 'scrollTop', row.top < top ? row.top - top : Math.max(0, under));
};

/** An `<option>`'s row. Text only, never markup. `mark` is the component's own attribute, which its rules are keyed on. */
export const optionNode = (doc: Document, mark: string, id: string, { value, label, disabled }: Pick<Suggestion, 'value' | 'label' | 'disabled'>): HTMLElement => {
  const node = doc.createElement('div');
  node.id = id;
  node.setAttribute('role', 'option');
  if (disabled) node.setAttribute('aria-disabled', 'true');
  for (const [name, text] of [['option-value', value], ['option-label', label === value ? '' : label]]) {
    if (text === '') continue;
    const line = doc.createElement('span');
    line.setAttribute('data-vera-part', name);
    line.setAttribute(mark, name);
    line.textContent = text;
    /** A space between the two: with no look they are one line, and one name. */
    if (node.hasChildNodes()) node.append(' ');
    node.append(line);
  }
  node.setAttribute('data-vera-part', 'option');
  node.setAttribute(mark, 'option');
  return node;
};

/** The part of a selector that drops the look: `data-vera-look="none"` on the node itself, on the component's own host, or on anything between them. What is around the host, a dialog, takes nothing. */
export const lookedUnder = (host: string): string => `:not([data-vera-look="none"],${host}[data-vera-look="none"] *,${host} [data-vera-look="none"] *)`;

/** What the list works by, with no look too: it scrolls in itself. */
export const suggestionKept = (mark: string): string =>
  `:where([${mark}="list"]){box-sizing:border-box;max-block-size:20em;max-inline-size:calc(100vi - 16px);overflow:auto;overscroll-behavior:contain}`;

/**
 * The list's look, and the look in forced colors, for its place in a
 * `@media (forced-colors:active)`. The active row is told by its fill and by an edge at its start, and in forced colors, which drop
 * fills, by the system's own pair.
 */
export const suggestionLook = (mark: string, host = `[${mark}-host]`): { look: string; fade: string; forced: string } => {
  const looked = lookedUnder(host);
  const part = (name: string, more = ''): string => `:where([${mark}="${name}"]${looked}${more})`;
  return {
    look:
      `${part('list')}{padding:4px;border:1px solid ${BORDER};border-radius:${RADIUS};background:${SURFACE};color:${FG};box-shadow:${SHADOW};font:inherit;text-align:start;list-style:none}` +
      `${part('option')}{box-sizing:border-box;min-block-size:24px;padding:6px 8px;border-inline-start:3px solid transparent;border-radius:calc(${RADIUS} - 4px);cursor:default;user-select:none;overflow-wrap:anywhere}` +
      `${part('option', ':hover')}{background:${HOVER}}` +
      `${part('option', '[aria-selected="true"]')}{background:${HOVER};border-inline-start-color:${ACCENT}}` +
      `${part('option', '[aria-disabled="true"]')}{color:${FG_MUTED};text-decoration:line-through}` +
      `${part('option-label')}{display:block;color:${FG_MUTED};font-size:.85em}` +
      `${part('more')}{display:block;padding:6px 8px;color:${FG_MUTED};font-size:.85em}`,
    fade: `@media (prefers-reduced-motion:no-preference){${part('list')}{transition:opacity 120ms ease}@starting-style{${part('list', ':popover-open')}{opacity:0}}}`,
    forced:
      `${part('list')}{border-color:CanvasText}` +
      `${part('option')}{border-inline-start-color:Canvas}` +
      `${part('option', '[aria-disabled="true"]')}{color:GrayText}` +
      `${part('option', '[aria-selected="true"]')}{forced-color-adjust:none;background:Highlight;color:HighlightText;border-inline-start-color:Highlight}` +
      /** The row's color, not the muted one: it is drawn on the system's highlight. */
      `${part('option', '[aria-selected="true"]')} :where([${mark}="option-label"]){color:HighlightText}`,
  };
};
