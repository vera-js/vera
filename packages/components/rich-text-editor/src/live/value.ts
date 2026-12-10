/**
 * **The HTML both ways**: the textarea's text read into a document, and the document written back as HTML, block by block.
 *
 * A top-level node that did not change is the same object in the next document, so its HTML is kept by node and only the block that changed is
 * written again: in a document of 1,000 blocks a letter's value is the one block and a join (0.07 ms in Chromium, Windows).
 */
import { DOMParser as ProseParser, DOMSerializer } from 'prosemirror-model';
import type { Node as ProseNode, Schema } from 'prosemirror-model';
import type { MarkupCheck } from './markup-check.js';
import { tagsOf } from './schema.js';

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

export const valueOf = (schema: Schema, check: MarkupCheck, harmless: ReadonlySet<string>, lossy: () => boolean, doc: Document): Value => {
  const parser = ProseParser.fromSchema(schema);
  const serializer = DOMSerializer.fromSchema(schema);
  const known = tagsOf(schema);
  const written = new WeakMap<ProseNode, string>();
  const box = doc.createElement('div');

  /**
   * What would not come back: an element no rule reads and nobody called harmless, text, a preformatted text to the space, and the values of
   * the attributes that carry meaning (`class`, `style` and `id` are not counted: a paste from a word processor sheds them by design). Listed by
   * name, each once.
   */
  const lostIn = (html: string, read: ProseNode): string[] => {
    const raw = new (doc.defaultView as Window & typeof globalThis).DOMParser().parseFromString(html, 'text/html').body;
    box.replaceChildren(serializer.serializeFragment(read.content, { document: doc }));
    const lost = new Set<string>();
    for (const element of raw.querySelectorAll('*')) {
      const tag = element.localName;
      if (!known.has(tag) && !harmless.has(tag)) lost.add(`<${tag}>`);
    }
    /** What is in a style or a script is no prose: its element is counted above, by its tag, and its text is not. */
    for (const element of raw.querySelectorAll(NO_PROSE)) element.remove();
    if (spaceless(raw.textContent ?? '') !== spaceless(read.textContent)) lost.add('text');
    if (preformatted(raw) !== preformatted(box)) lost.add('<pre> spacing');
    for (const name of MEANING) {
      const kept = valuesOf(box, name);
      for (const [value, count] of valuesOf(raw, name)) if ((kept.get(value) ?? 0) < count) lost.add(name);
    }
    box.replaceChildren();
    return [...lost];
  };

  return {
    read: (html) => {
      const read = parser.parse(check.clean(html, doc));
      if (html.trim() !== '' && !lossy()) {
        const lost = lostIn(html, read);
        if (lost.length > 0) throw Object.assign(new Error(`[vera] the editor would lose ${lost.join(', ')}`), { kept: lost });
      }
      return read;
    },
    write: (read) => {
      /** One empty paragraph is no text: the field is as empty as it began. */
      if (read.childCount === 1 && read.firstChild!.type.name === 'paragraph' && read.firstChild!.content.size === 0) return '';
      const parts: string[] = [];
      read.forEach((node) => {
        let html = written.get(node);
        if (html === undefined) {
          box.replaceChildren(serializer.serializeNode(node, { document: doc }));
          html = box.innerHTML;
          written.set(node, html);
        }
        parts.push(html);
      });
      return parts.join('\n');
    },
  };
};
