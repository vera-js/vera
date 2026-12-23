/**
 * **The HTML both ways**: the textarea's text read into a document, and the document written back as HTML, block by block.
 *
 * A top-level node that did not change is the same object in the next document, so its HTML is kept by node and only the block that changed is
 * written again: in a document of 1,000 blocks a letter's value is the one block and a join (0.07 ms in Chromium, Windows).
 */
import { DOMParser as ProseParser } from 'prosemirror-model';
import type { Node as ProseNode } from 'prosemirror-model';
import { betweenOf, noting } from './bag.js';
import { parsedBy } from './markup-check.js';
import { isBetween } from './own.js';
import type { Own } from './own.js';
import { pageOnlyOf, tagsOf } from './schema.js';
import type { Made } from './schema.js';
import { writerOf } from './writer.js';

export type Value = {
  /** The text as a document. Throws `kept` where the schema would lose some of it and that may not be. */
  read: (html: string) => ProseNode;
  write: (doc: ProseNode) => string;
};

/** What `read` throws: the textarea stays, and the host says why. */
export type Kept = Error & { kept: string[] };
export const isKept = (error: unknown): error is Kept => error instanceof Error && Array.isArray((error as Partial<Kept>).kept);

const spaceless = (text: string): string => text.replace(/\s+/g, '');

/** The attributes whose loss loses meaning while the tag and the text stay. `colspan` and `rowspan` join them with tables. */
const MEANING = ['href', 'src', 'alt'];
/** Elements whose text is not prose: a paste from a word processor or a whole document brings them. */
const NO_PROSE = 'style, script, template, noscript, title, meta, link';

/**
 * Each `<pre>`'s text, to the space. One newline right after `<pre>` is dropped by the HTML parser and not by a tree drawn from nodes, so it is
 * dropped on both sides.
 */
const preformatted = (root: Element): string => [...root.querySelectorAll('pre')].map((pre) => (pre.textContent ?? '').replace(/^\n/, '')).join('\u0000');

/** How many times each value of `name` is in `root`. */
const valuesOf = (root: Element, name: string): Map<string, number> => {
  const counted = new Map<string, number>();
  for (const element of root.querySelectorAll(`[${name}]`)) {
    const value = element.getAttribute(name) ?? '';
    counted.set(value, (counted.get(value) ?? 0) + 1);
  }
  return counted;
};

export const valueOf = ({ schema, check, harmless, page, drawings }: Made, lossy: () => boolean, doc: Document): Value => {
  const parser = ProseParser.fromSchema(schema);
  const writer = writerOf(drawings, doc);
  const known = tagsOf(schema);
  const pageOnly = pageOnlyOf(schema);
  const written = new WeakMap<ProseNode, { before: string | undefined; html: string }>();

  /** What of a text its document is held to: read before the text is cleaned for the schema, on the one tree that both use. */
  const factsOf = (raw: Element) => {
    const tags = new Set<string>();
    for (const { localName } of raw.querySelectorAll('*')) if (!known.has(localName) && !harmless.has(localName)) tags.add(`<${localName}>`);
    /** What is in a style or a script is no prose: its element is counted above, by its tag, and its text is not. */
    for (const element of raw.querySelectorAll(NO_PROSE)) element.remove();
    return { tags, text: spaceless(raw.textContent ?? ''), spaced: preformatted(raw), values: MEANING.map((name) => [name, valuesOf(raw, name)] as const) };
  };
  /**
   * How many of each element that is only kept are in a tree, but for those another rule took: fewer in what is written is a loss, where the schema has no place for
   * one (a `span` in a `code`, a `div` in a figure).
   */
  const onlyKeptIn = (root: Element): Map<string, number> => {
    const counted = new Map<string, number>();
    if (pageOnly !== '') for (const element of root.querySelectorAll(pageOnly)) if (!page.taken.has(element) && !harmless.has(element.localName)) counted.set(element.localName, (counted.get(element.localName) ?? 0) + 1);
    return counted;
  };
  /**
   * What would not come back: an element no rule reads and nobody called harmless, an attribute that is refused, text, a preformatted text to the space, and the
   * values of the attributes that carry meaning. Listed by name, each once.
   */
  const lostOf = ({ tags, text, spaced, values }: ReturnType<typeof factsOf>, refused: ReadonlySet<string>, only: ReadonlyMap<string, number>, read: ProseNode): string[] => {
    const back = writer.tree(read.content);
    const lost = new Set([...tags, ...refused]);
    const came = onlyKeptIn(back);
    for (const [tag, count] of only) if ((came.get(tag) ?? 0) < count) lost.add(`<${tag}>`);
    if (text !== spaceless(read.textContent)) lost.add('text');
    if (spaced !== preformatted(back)) lost.add('<pre> spacing');
    for (const [name, had] of values) {
      const kept = valuesOf(back, name);
      for (const [value, count] of had) if ((kept.get(value) ?? 0) < count) lost.add(name);
    }
    return [...lost];
  };

  return {
    read: (html) => {
      /** In a body from its first character: a comment or a style that begins the text would go before it, or in the head, and be lost with no word said. */
      const raw = parsedBy(`<body>${html}`, doc);
      const facts = html.trim() === '' || lossy() ? null : factsOf(raw);
      const { before, after } = betweenOf(raw);
      const refused = new Set<string>();
      let read = parser.parse(check.scrub(raw, noting(page, before, refused)));
      if (facts !== null) {
        const lost = lostOf(facts, refused, onlyKeptIn(raw), read);
        if (lost.length > 0) throw Object.assign(new Error(`[vera] the editor would lose ${lost.join(', ')}`), { kept: lost });
      }
      /** Its one paragraph is the engine's: there is no `<p>` in the text, and there are words. */
      const bare = read.childCount === 1 && read.firstChild!.type.name === 'paragraph' && read.firstChild!.content.size > 0 && raw.querySelector('p') === null;
      if (after !== '' || bare) read = read.type.create({ after, bare }, read.content);
      return read;
    },
    write: (read) => {
      /** One empty paragraph is no text: the field is as empty as it began. */
      if (read.childCount === 1 && read.firstChild!.type.name === 'paragraph' && read.firstChild!.content.size === 0) return '';
      const loose = read.attrs.bare === true && read.childCount === 1 && read.firstChild!.type.name === 'paragraph' && read.firstChild!.attrs.own === null;
      let text = '';
      read.forEach((node, _offset, index) => {
        let part = written.get(node);
        if (part === undefined) {
          const { before } = (node.attrs.own as Own | null | undefined) ?? {};
          /** The last lock on it, as the writer has one on an attribute. */
          part = { before: before !== undefined && isBetween(before) ? before : undefined, html: writer.html(node) };
          written.set(node, part);
        }
        /** While it is one plain paragraph: of two blocks each has its tags, and one of another kind says which. */
        if (loose) part = { before: '', html: part.html.slice('<p>'.length, -'</p>'.length) };
        text += (part.before ?? (index === 0 ? '' : '\n')) + part.html;
      });
      const after = read.attrs.after as string;
      return isBetween(after) ? text + after : text;
    },
  };
};
