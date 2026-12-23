/**
 * **The HTML both ways**: the textarea's text read into a document, and the document written back as HTML, block by block.
 *
 * A top-level node that did not change is the same object in the next document, so its HTML is kept by node and only the block that changed is
 * written again: in a document of 1,000 blocks a letter's value is the one block and a join (0.07 ms in Chromium, Windows).
 */
import type { Node as ProseNode } from 'prosemirror-model';
import { parsedBy } from './markup-check.js';
import { isBetween, ownOf, refusedIn } from './own.js';
import { readerOf, withOwn } from './reader.js';
import type { Made } from './schema.js';
import { writerOf } from './writer.js';

export type Value = {
  /** The text as a document. Throws `kept` where something in it could run, and it may not be left out. */
  read: (html: string) => ProseNode;
  write: (doc: ProseNode) => string;
};

/** What `read` throws: the textarea stays, and the host says why. */
export type Kept = Error & { kept: string[] };
export const isKept = (error: unknown): error is Kept => error instanceof Error && Array.isArray((error as Partial<Kept>).kept);

/** A block as it is written. `words`: the same with no tag, where it is a paragraph with nothing of its own on it; and whether the page wrote it so. */
type Written = { before: string | undefined; html: string; words: string | null; isLoose: boolean };

/** A whole document, or a tag of one: the parser takes these for its own and none of them is in what it makes. */
const WHOLE = /^(?:\s|<!--[^]*?-->)*<(!doctype|html|head|body)\b/i;

export const valueOf = (made: Made, lossy: () => boolean, doc: Document): Value => {
  const { schema, harmless, drawings } = made;
  const writer = writerOf(drawings, doc);
  const reader = readerOf(made, writer);
  const written = new WeakMap<ProseNode, Written>();

  return {
    read: (html) => {
      /** In a body from its first character: a comment or a style that begins the text would go before it, or in the head, and be lost with no word said. */
      const raw = parsedBy(`<!doctype html><body>${html}`, doc);
      /** A parser may make several nodes of one text, and one of them all white space is not what stands between two blocks. */
      raw.normalize();
      const drop = lossy();
      const refused = refusedIn(raw, (tag) => harmless.has(tag), drop);
      const whole = WHOLE.exec(html);
      if (whole !== null) refused.push(`<${whole[1].toLowerCase()}>`);
      if (refused.length > 0 && !drop) throw Object.assign(new Error(`[vera] the editor would lose ${refused.join(', ')}`), { kept: refused });
      const { parts, after } = reader.read(raw.childNodes);
      const blocks: ProseNode[] = [];
      for (const { blocks: its, before } of parts)
        its.forEach((block, index) => {
          /** Between two a new line is what the editor writes anyway, and nothing before the first. */
          const isUsual = index > 0 || before === '' || (before === '\n' && blocks.length > 0);
          blocks.push(isUsual ? block : withOwn(block, { before }));
        });
      const { doc: top } = schema.nodes;
      /** One run of words and nothing else is the document's to say, so it holds for the next words written in its place. */
      const [only] = blocks;
      const own = blocks.length === 1 ? ownOf(only.attrs) : null;
      const bare = own?.bare === true && only.type.name === 'paragraph';
      if (bare) blocks[0] = only.type.create(own.before === undefined ? null : { own: { attributes: [], before: own.before } }, only.content);
      return top.createAndFill({ after: isBetween(after) ? after : '', bare }, blocks)!;
    },
    write: (read) => {
      /** One empty paragraph is no text: the field is as empty as it began. */
      if (read.childCount === 1 && read.firstChild!.type.name === 'paragraph' && read.firstChild!.content.size === 0) return '';
      let text = '';
      /** Whether the last one was written as words with no tag. */
      let isLoose = false;
      const isOne = read.attrs.bare === true && read.childCount === 1;
      read.forEach((node, _offset, index) => {
        let part = written.get(node);
        if (part === undefined) {
          const { before, bare, attributes = [] } = ownOf(node.attrs) ?? {};
          const html = writer.html(node);
          part = {
            /** The last lock on it, as the writer has one on an attribute. */
            before: before !== undefined && isBetween(before) ? before : undefined,
            html,
            words: node.type.name === 'paragraph' && node.content.size > 0 && attributes.length === 0 ? html.slice('<p>'.length, -'</p>'.length) : null,
            isLoose: bare === true,
          };
          written.set(node, part);
        }
        const { before = index === 0 ? '' : '\n', html, words } = part;
        /** The whole text, while it is one plain paragraph: of two blocks each has its tags. And words beside a block, unless there are such before them. */
        isLoose = !isLoose && words !== null && (isOne || part.isLoose);
        text += before + (isLoose ? words : html);
      });
      const after = read.attrs.after as string;
      return isBetween(after) ? text + after : text;
    },
  };
};
