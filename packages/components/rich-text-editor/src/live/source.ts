/**
 * **Where in the page's text each top-level node begins and ends**, so a block nobody changed is written back in the page's own characters: its quotes, its capitals,
 * its entities, its line breaks.
 *
 * The text is read a second time by its tags alone, with no second parse. Places are given only where the two readings agree: every element closed in its own order, and
 * the same nodes at the top, by kind and number. An element the parser drops there is never among them, and one it ends early makes a node more, so then each is the
 * node of its own characters, and is so wherever they are written. HTML with elements left open has no places, and is written as the editor writes it.
 */
import { isBetween } from './own.js';

export type Places = ReadonlyMap<Node, readonly [from: number, to: number]>;

const NONE: Places = new Map();
/** A tag as the parser reads one, with quotes where a value may have them. A value with none is taken to its end: at each `/` in it there would be a second way to read on, and twenty of them would hang the page. */
const TAG = /<(\/?)([a-z][^\t\n\f\r />]*)(?:[\t\n\f\r /]+[^\t\n\f\r />=]+(?:[\t\n\f\r ]*=[\t\n\f\r ]*(?:"[^"]*"|'[^']*'|[^\t\n\f\r "'=<>`]+(?=[\t\n\f\r >])))?)*[\t\n\f\r /]*>/iy;
const VOID = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
/** Their text is no markup, so their end is not found here. */
const RAW = new Set('script style textarea title xmp iframe noembed noframes noscript plaintext'.split(' '));

type Span = { name: string; from: number; to: number };

const spansOf = (html: string): Span[] | null => {
  const spans: Span[] = [];
  const open: string[] = [];
  let at = 0;
  const top = (name: string, to: number): void => {
    if (open.length === 0) spans.push({ name, from: at, to });
  };
  while (at < html.length) {
    if (html[at] === '<') {
      if (html[at + 1] === '!' || html[at + 1] === '?') {
        const end = html.indexOf(html[at + 1] === '!' ? '-->' : '>', at) + (html[at + 1] === '!' ? 3 : 1);
        if (end <= at || !isBetween(html.slice(at, end))) return null;
        top('#comment', end);
        at = end;
        continue;
      }
      TAG.lastIndex = at;
      const found = TAG.exec(html);
      if (found !== null) {
        const name = found[2].toLowerCase();
        const end = TAG.lastIndex;
        if (RAW.has(name)) return null;
        if (found[1] === '') {
          top(name, end);
          if (!VOID.has(name)) open.push(name);
        } else {
          if (open.pop() !== name) return null;
          spans[spans.length - 1].to = end;
        }
        at = end;
        continue;
      }
      if (/[a-z/]/i.test(html[at + 1] ?? '')) return null;
    }
    const next = html.indexOf('<', at + 1);
    const end = next < 0 ? html.length : next;
    /** Words in a table and in no cell go before it, into the words that are there: the one case that makes no node more. */
    if (open.filter((name) => /^(?:table|t[dh]|caption)$/.test(name)).pop() === 'table' && /[^\t\n\f\r ]/.test(html.slice(at, end))) return null;
    const last = spans[spans.length - 1];
    /** A sign that begins no tag is of the words before it. */
    if (open.length === 0 && last?.name === '#text') last.to = end;
    else top('#text', end);
    at = end;
  }
  return open.length === 0 ? spans : null;
};

/** The place of each of `body`'s nodes in the text it was parsed from, for those that are there as they were written. */
export const placesOf = (html: string, body: Element): Places => {
  const spans = spansOf(html);
  const nodes = [...body.childNodes];
  if (spans === null || spans.length !== nodes.length || spans.some(({ name }, index) => name !== nodes[index].nodeName.toLowerCase())) return NONE;
  return new Map(spans.map(({ from, to }, index) => [nodes[index], [from, to]]));
};
