/**
 * **The commands as plain data**: what one is called, how well a text finds it, and which of those found is active at once. No state, and no DOM but the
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

/** A word of `text` starts at `at`: the text's start, or after anything but a letter or a digit. */
const startsAt = (text: string, at: number): boolean => at === 0 || !/[\p{L}\p{N}]/u.test(text.charAt(at - 1));

/** A word in `text` begins with `query`, both folded. An empty query begins every text. */
export const begins = (text: string, query: string): boolean => {
  for (let at = text.indexOf(query); at >= 0; at = text.indexOf(query, at + 1)) if (startsAt(text, at)) return true;
  return false;
};

/** The letters of `word` from its `from`th, in order in `line` from `at`, each the first it can be. */
const fits = (line: string, word: string, from: number, at: number): boolean => {
  for (let i = from; i < word.length; i++) if ((at = line.indexOf(word.charAt(i), at) + 1) === 0) return false;
  return true;
};

/**
 * How well a folded word is found in one line, 0 for not at all: the line's start 4, a word's start 3, inside a word 2, and its
 * letters in order with gaps between 1 to 2, more for each letter at a word's start or right after the one before. A letter goes
 * to the next word's start where the rest still fits after it: "gp" is "git push"'s two words, not its "g" and the first "p".
 */
const scoreIn = (line: string, word: string): number => {
  const at = line.indexOf(word);
  if (at >= 0) return at === 0 ? 4 : begins(line, word) ? 3 : 2;
  if (!fits(line, word, 0, 0)) return 0;
  let bonus = 0;
  let last = -2;
  for (let i = 0; i < word.length; i++) {
    let next = line.indexOf(word.charAt(i), last + 1);
    for (let start = next; start >= 0; start = line.indexOf(word.charAt(i), start + 1))
      if (startsAt(line, start) && fits(line, word, i + 1, start + 1)) {
        next = start;
        break;
      }
    if (startsAt(line, next) || next === last + 1) bonus++;
    last = next;
  }
  return 1 + bonus / (word.length + 1);
};

/**
 * The commands that hold each word of a folded `query` by its letters in order, best first, ties in the author's order. A word
 * found in the name scores over the same found in the keywords; the name the query is, in full, comes first of all.
 */
export const ranked = (commands: readonly Command[], query: string): Command[] => {
  const words = query.split(/\s+/);
  const scored: [number, Command][] = [];
  for (const command of commands) {
    const cut = command.text.indexOf('\n');
    const name = command.text.slice(0, cut);
    const keywords = command.text.slice(cut + 1);
    let total = name === query ? 100 : 0;
    for (const word of words) {
      const score = Math.max(scoreIn(name, word), scoreIn(keywords, word) - 0.5);
      if (score <= 0) {
        total = -1;
        break;
      }
      total += score;
    }
    if (total > 0) scored.push([total, command]);
  }
  return scored.sort((a, b) => b[0] - a[0]).map(([, command]) => command);
};

/** The one Enter runs while the user has not moved: the first with a word that begins with the query, else the first. One that does nothing only if all do. */
export const best = (found: readonly Command[], query: string): Command | null => {
  const ready = found.filter(({ node }) => node.getAttribute('aria-disabled') !== 'true');
  const from = ready.length > 0 ? ready : found;
  return from.find(({ text }) => begins(text, query)) ?? from[0] ?? null;
};
