/**
 * **The commands as plain data**: what one is called, and which of those found is active at once. No state, and no DOM but the
 * nodes a command carries.
 */
import { flatText } from '@verajs/components-utils';

/** One command. */
export type Command = {
  /** The author's own link or button. */
  node: HTMLElement;
  /** It, and each `<li>` around it inside the list: what is hidden when nothing in it is found. */
  boxes: Element[];
  /** Its `value`, else its name. */
  value: string;
  /** Its name and its keywords, folded, with a line break between: a typed word holds none, so it never matches across. */
  text: string;
};

/** The words in a node. A shown shortcut's `<kbd>` is left out, or "ctrl" would find every command that has one. */
const wordsIn = (node: Element): string => {
  let text = '';
  for (const child of node.childNodes)
    if (child.nodeType === 3) text += child.nodeValue ?? '';
    else if (child.nodeType === 1 && !(child as Element).matches('kbd,vera-kbd,[hidden],[aria-hidden="true"]')) text += ` ${wordsIn(child as Element)} `;
  return text;
};
/** A command's name: what it is found by, beside its keywords. */
export const nameOf = (node: Element): string => flatText(node.getAttribute('aria-label') ?? wordsIn(node));

/** A word in `text` begins with `query`, both folded. An empty query begins every text. */
export const begins = (text: string, query: string): boolean => {
  for (let at = text.indexOf(query); at >= 0; at = text.indexOf(query, at + 1)) if (at === 0 || !/[\p{L}\p{N}]/u.test(text.charAt(at - 1))) return true;
  return false;
};

/** The one Enter runs while the user has not moved: the first with a word that begins with the query, else the first. One that does nothing only if all do. */
export const best = (found: readonly Command[], query: string): Command | null => {
  const ready = found.filter(({ node }) => node.getAttribute('aria-disabled') !== 'true');
  const from = ready.length > 0 ? ready : found;
  return from.find(({ text }) => begins(text, query)) ?? from[0] ?? null;
};
