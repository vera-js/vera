/**
 * **The HTML both ways**: the textarea's text read into a document, and the document written back as HTML, block by block.
 *
 * A top-level node that did not change is the same object in the next document, so its HTML is kept by node and only the block that changed is
 * written again: in a document of 1,000 blocks a letter's value is the one block, two lookups for each other one and a join.
 *
 * **A block nobody changed is written in the page's own characters**, and so is what stands between two such blocks. The page's are found by the HTML the editor has for
 * the block, and not by its node: an undo gives an equal block, not the same one.
 */
import type { Node as ProseNode } from 'prosemirror-model';
import { askFor } from './directives.js';
import { parsedBy } from './markup-check.js';
import { isBetween, ownOf, refusedIn } from './own.js';
import { readerOf, trimmed, withOwn } from './reader.js';
import type { Made } from './schema.js';
import { placesOf } from './source.js';
import type { Places } from './source.js';
import { htmlOf, writerOf } from './writer.js';

export type Value = {
  /** The text as a document. Throws `kept` where something in it could run, and it may not be left out. */
  read: (html: string) => ProseNode;
  write: (doc: ProseNode) => string;
};

/** What `read` throws: the textarea stays, and the host says why. */
export type Kept = Error & { kept: string[] };
export const isKept = (error: unknown): error is Kept => error instanceof Error && Array.isArray((error as Partial<Kept>).kept);

/** A block of the page's: the editor's HTML for it, the page's characters, and the editor's HTML for the block before it, where the page had nothing between the two. */
type Piece = { ours: string; page: string; beside: string | null };
/**
 * A block as the editor writes it. `words` is the same with no tag, where it is a paragraph with nothing of its own on it, and `isLoose` says that the page wrote it so.
 * `piece` is the page's, on the very block that was read.
 */
type Written = { before: string | undefined; ours: string; words: string | null; isLoose: boolean; piece?: Piece };
/** What is known of the text last read: another window's editor over the same text goes on with it. */
export type Known = { nodes: WeakMap<ProseNode, Written>; pieces: Map<string, Piece> };

/** A whole document, or a tag of one: the parser takes these for its own and none of them is in what it makes. A comment has one end here: with a second way to read it on, two dozen of them would hang the page. */
const WHOLE = /^(?:\s|<!--(?:(?!-->)[^])*-->)*<(!doctype|html|head|body)\b/i;

export const valueOf = (made: Made, lossy: () => boolean, doc: Document, known: Known, isTrusted: () => boolean): Value => {
  const { schema, harmless, drawings } = made;
  const writer = writerOf(drawings, doc);
  /** Of the text that is being read. */
  let source: { text: string; places: Places } | null = null;
  const sourceOf = (nodes: readonly Node[]): string | null => {
    if (source === null || !nodes.every((node) => source!.places.has(node))) return null;
    const { text, places } = source;
    return trimmed(text.slice(places.get(nodes[0])![0], places.get(nodes[nodes.length - 1])![1]));
  };
  const reader = readerOf(made, writer);

  const writtenOf = (node: ProseNode, ours: string, piece?: Piece): Written => {
    const { before, bare, attributes = [] } = ownOf(node.attrs) ?? {};
    const part = {
      /** The last lock on it, as the writer has one on an attribute. */
      before: before !== undefined && isBetween(before) ? before : undefined,
      ours,
      words: node.type.name === 'paragraph' && node.content.size > 0 && attributes.length === 0 ? ours.slice('<p>'.length, -'</p>'.length) : null,
      isLoose: bare === true,
      piece,
    };
    known.nodes.set(node, part);
    return part;
  };

  return {
    read: (html) => {
      /** In a body from its first character: a comment or a style that begins the text would go before it, or in the head, and be lost with no word said. */
      const raw = parsedBy(`<!doctype html><body>${html}`, doc);
      /** A parser may make several nodes of one text, and one of them all white space is not what stands between two blocks. */
      raw.normalize();
      const drop = lossy();
      source = { text: html, places: placesOf(html, raw) };
      known.nodes = new WeakMap();
      known.pieces = new Map();
      const refused = refusedIn(raw, (tag) => harmless.has(tag), drop, isTrusted());
      /** What was left out does not come back by the page's own characters. */
      if (refused.length > 0) source = null;
      const whole = WHOLE.exec(html);
      if (whole !== null) refused.push(`<${whole[1].toLowerCase()}>`);
      if (refused.length > 0 && !drop) throw Object.assign(new Error(`[vera] the editor would lose ${refused.join(', ')}`), { kept: refused });
      if (__DEV__) askFor(raw, doc);
      const { parts, after } = reader.read(raw.childNodes);
      const blocks: ProseNode[] = [];
      /** The page's, and the editor's HTML with its tags, for each block that is one element or one run of words. */
      const found: [index: number, ours: string, piece: Piece][] = [];
      let beside: string | null = null;
      for (const { blocks: its, nodes, isRun, before, made: tree } of parts) {
        const ours = its.length !== 1 ? null : typeof tree === 'string' ? tree : htmlOf(tree);
        if (ours !== null) {
          const piece = { ours, page: sourceOf(nodes) ?? ours, beside: before === '' ? beside : null };
          const had = known.pieces.get(ours);
          /** Two blocks that are one to the editor and two to the page: once written over, neither has the other's characters. */
          known.pieces.set(ours, had === undefined || had.page === piece.page ? piece : { ours, page: ours, beside: null });
          found.push([blocks.length, isRun && typeof tree !== 'string' ? `<p>${ours}</p>` : ours, piece]);
        }
        beside = ours;
        its.forEach((block, index) => {
          /** Between two a new line is what the editor writes anyway, and nothing before the first. */
          const isUsual = index > 0 || before === '' || (before === '\n' && blocks.length > 0);
          blocks.push(isUsual ? block : withOwn(block, { before }));
        });
      }
      const { doc: top } = schema.nodes;
      /** One run of words and nothing else is the document's to say, so it holds for the next words written in its place. */
      const [only] = blocks;
      const own = blocks.length === 1 ? ownOf(only.attrs) : null;
      const bare = own?.bare === true && only.type.name === 'paragraph';
      if (bare) blocks[0] = only.type.create(own.before === undefined ? null : { own: { attributes: [], before: own.before } }, only.content);
      for (const [index, ours, piece] of found) writtenOf(blocks[index], ours, piece);
      source = null;
      return top.createAndFill({ after, bare }, blocks)!;
    },
    write: (read) => {
      const after = isBetween(read.attrs.after as string) ? (read.attrs.after as string) : '';
      /** One empty paragraph is no text: the field is as empty as it began, but for a comment of the page's. */
      if (read.childCount === 1 && read.firstChild!.type.name === 'paragraph' && read.firstChild!.content.size === 0) {
        const { before = '' } = ownOf(read.firstChild!.attrs) ?? {};
        const stood = (isBetween(before) ? before : '') + after;
        return trimmed(stood) === '' ? '' : stood;
      }
      let all = '';
      /** The last one's HTML by the editor, and whether it was written as words with no tag. */
      let last: string | null = null;
      let isLoose = false;
      const isOne = read.attrs.bare === true && read.childCount === 1;
      read.forEach((node) => {
        const { before, words, isLoose: isWords, ...part } = known.nodes.get(node) ?? writtenOf(node, writer.html(node));
        /** The whole text, while it is one plain paragraph: of two blocks each has its tags. And words beside a block, unless there are such before them. */
        isLoose = !isLoose && words !== null && (isOne || isWords);
        const ours: string = isLoose ? words! : part.ours;
        const piece = part.piece?.ours === ours ? part.piece : known.pieces.get(ours);
        all += (before ?? (last === null || piece?.beside === last ? '' : '\n')) + (piece?.page ?? ours);
        last = ours;
      });
      return all + after;
    },
  };
};
