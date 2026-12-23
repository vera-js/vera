/**
 * **Whether what the editor writes is what the page wrote.** The two trees are read side by side: each element with its attributes, each comment, and the text. What
 * may differ is what a browser shows alike: white space that collapses or stands between two blocks. Anything else is named, so none of it goes with no word said.
 */
import { WORDS } from './own.js';
import type { Tags } from './bag.js';

export type Alike = {
  tags: Tags;
  /** What a plugin says may go: these elements' own tags, and what its rules say is nothing. */
  harmless: ReadonlySet<string>;
  ignored: string;
  /** Tags that became another by a plugin's drawing: `mark>strong`. */
  drawn: ReadonlySet<string>;
};

/** An element where it begins, a text or a comment as `"words` and `<!--words`, and `/` where an element ends. */
type Token = Element | string;

const SPACE = /[\t\n\f\r ]+/;
const isPre = (element: Element): boolean => element.localName === 'pre' || element.localName === 'textarea';

const tokensOf = (nodes: Iterable<Node>, { tags, harmless, ignored }: Alike): Token[] => {
  const found: Token[] = [];
  /** Where the last white space is that nothing has followed yet: before a break or an end it is not seen. */
  let space = -1;
  let fresh = true;
  const put = (text: string): void => {
    const last = found[found.length - 1];
    if (typeof last === 'string' && last[0] === '"') found[found.length - 1] = last + text;
    else found.push(`"${text}`);
  };
  const breaks = (): void => {
    if (space >= 0) {
      const text = (found[space] as string).slice(0, -1);
      found.splice(space, 1, ...(text === '"' ? [] : [text]));
    }
    space = -1;
    fresh = true;
  };
  const visit = (node: Node, pre: boolean): void => {
    if (node.nodeType === 8) found.push(`<!--${(node as Comment).data}`);
    else if (node.nodeType === 3 && pre) put((node as Text).data);
    else if (node.nodeType === 3)
      (node as Text).data.split(SPACE).forEach((word, index) => {
        if (index > 0 && !fresh && space < 0) {
          put(' ');
          space = found.length - 1;
        }
        if (word === '') return;
        put(word);
        space = -1;
        fresh = false;
      });
    else if (node.nodeType === 1) {
      const element = node as Element;
      const { localName } = element;
      if (ignored !== '' && element.matches(ignored)) return;
      const goes = harmless.has(localName);
      const isBreak = !goes && (!tags.inline.has(localName) || localName === 'br');
      if (isBreak) breaks();
      if (!goes) found.push(element);
      for (const child of element.childNodes) visit(child, pre || isPre(element));
      if (!goes) found.push('/');
      if (isBreak) breaks();
    }
  };
  for (const node of nodes) visit(node, false);
  breaks();
  return found;
};

/** The first name the page has on an element and ours has not, or has otherwise; null where there is none. More may be on ours: what a plugin's drawing writes is its own. */
const lostOf = (page: Element, ours: Element): string | null => {
  for (const { name, value } of page.attributes) {
    const its = ours.getAttribute(name);
    if (its === value) continue;
    const words = WORDS.includes(name) && its !== null ? its.toLowerCase().split(SPACE) : null;
    if (words === null || !value.toLowerCase().split(SPACE).every((word) => word === '' || words.includes(word))) return name;
  }
  return null;
};

/** What is lost, in a few words for development, and the page's element it is or is in. */
export type Loss = { what: string; at: Element | null };

/** The element that is open at a token. */
const around = (tokens: readonly Token[], index: number): Element | null => {
  let ended = 0;
  for (let i = Math.min(index, tokens.length) - 1; i >= 0; i--) {
    const token = tokens[i];
    if (token === '/') ended++;
    else if (typeof token === 'object' && ended-- === 0) return token;
  }
  return null;
};

/** What of the page's nodes is not in ours as it was; null where nothing is lost. */
export const lossOf = (page: Iterable<Node>, ours: Iterable<Node>, alike: Alike): Loss | null => {
  const theirs = tokensOf(page, alike);
  const back = tokensOf(ours, alike);
  for (let i = 0; i < Math.max(theirs.length, back.length); i++) {
    const [one, other] = [theirs[i], back[i]];
    if (one === other) continue;
    if (typeof one === 'object' && typeof other === 'object') {
      const name = one.localName === other.localName || alike.drawn.has(`${one.localName}>${other.localName}`) ? lostOf(one, other) : `<${one.localName}>`;
      if (name === null) continue;
      return { what: __DEV__ ? name : '', at: one };
    }
    if (typeof one === 'object') return { what: __DEV__ ? `<${one.localName}>${one.parentElement === null ? '' : ` in <${one.parentElement.localName}>`}` : '', at: one };
    return { what: __DEV__ ? (one?.startsWith('<!--') === true ? 'a comment' : 'text') : '', at: around(theirs, i) };
  }
  return null;
};
