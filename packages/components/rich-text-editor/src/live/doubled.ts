/**
 * **One id stays one.** A split, a paste or a copying drag writes a block's attributes twice, and of those an `id`, a `name` and the comment that stood before the
 * block may be there once. After each change the blocks it touched are read, as they are and as they were: only where one of these is there more often than before
 * is the document looked through, and what the change itself made too many is taken from the later one, or from the empty one. A page that had an id twice keeps both.
 *
 * What the page writes is the page's, and an undo gives back what was: neither is read.
 */
import { isHistoryTransaction } from 'prosemirror-history';
import type { Mark, Node as ProseNode } from 'prosemirror-model';
import { Plugin, PluginKey } from 'prosemirror-state';
import type { Transaction } from 'prosemirror-state';
import { Mapping } from 'prosemirror-transform';
import { ownOf } from './own.js';
import type { Own, Pair } from '../types.js';

/** Set on a transaction that puts in what the page wrote on the textarea. */
export const fromPage = new PluginKey<undefined>('vera-from-page');

/** One place of an id, a name or a comment: the node it is on, or, on a mark, the run of words that has it; and where the top block that is in begins. */
type Place = { key: string; node: ProseNode; mark?: Mark; from: number; to: number; top: number };

const NONE: Own = { attributes: [] };
const COMMENT = /<!--[^]*?-->/g;
const isOnce = ([name]: Pair): boolean => name === 'id' || name === 'name';
const keyOf = ([name, value]: Pair): string => `${name}=${value}`;
/** Which of these a bag holds. */
const keysOf = ({ before = '', after = '', attributes, inner = {} }: Own): string[] => [...attributes, ...Object.values(inner).flat()].filter(isOnce).map(keyOf).concat((before + after).match(COMMENT) ?? []);
/** The bag less one of them. */
const without = ({ before = '', after = '', attributes, inner, ...rest }: Own, key: string): Own => {
  const less = (pairs: readonly Pair[]): readonly Pair[] => pairs.filter((pair) => !isOnce(pair) || keyOf(pair) !== key);
  const stood = { before: before.replace(key, ''), after: before.includes(key) ? after : after.replace(key, '') };
  return {
    ...rest,
    attributes: less(attributes),
    ...(inner === undefined ? null : { inner: Object.fromEntries(Object.entries(inner).map(([tag, pairs]) => [tag, less(pairs)])) }),
    /** With nothing left of it, what stands there is again what the editor writes. */
    ...Object.fromEntries(Object.entries(stood).filter(([, text]) => text !== '')),
  };
};

/** The places in a node that stands at `at`, in the document's order. */
const placesIn = (node: ProseNode, at: number, top: number, found: Place[]): void => {
  const own = ownOf(node.attrs);
  if (own !== null) for (const key of keysOf(own)) found.push({ key, node, from: at, to: at + node.nodeSize, top });
  /** The runs that the child before is in. */
  let runs: Place[] = [];
  node.forEach((child, offset) => {
    const from = at + 1 + offset;
    const to = from + child.nodeSize;
    const going = runs.filter(({ mark }) => mark!.isInSet(child.marks));
    for (const run of going) run.to = to;
    for (const mark of child.marks) {
      const bag = ownOf(mark.attrs);
      if (bag === null || going.some((run) => run.mark!.eq(mark))) continue;
      for (const key of keysOf(bag)) going.push({ key, node: child, mark, from, to, top });
    }
    for (const run of going) if (!runs.includes(run)) found.push(run);
    runs = going;
    if (!child.isText) placesIn(child, from, top, found);
  });
};
const placesOf = (doc: ProseNode, first = 0, last = doc.childCount - 1): Place[] => {
  const found: Place[] = [];
  doc.forEach((block, offset, index) => {
    if (index >= first && index <= last) placesIn(block, offset, offset, found);
  });
  return found;
};
const countOf = (places: readonly Place[]): Map<string, number> => {
  const counted = new Map<string, number>();
  for (const { key } of places) counted.set(key, (counted.get(key) ?? 0) + 1);
  return counted;
};

/** What is in the top blocks that a range of `doc` touches. */
const countIn = (doc: ProseNode, from: number, to: number): Map<string, number> => {
  const at = (pos: number): number => doc.resolve(Math.min(Math.max(pos, 0), doc.content.size)).index(0);
  /** A place between two blocks touches both. */
  return countOf(placesOf(doc, at(from - 1), at(to)));
};

export const once = (): Plugin =>
  new Plugin({
    appendTransaction: (transactions, { doc: old }, now): Transaction | null => {
      if (!transactions.some((tr) => tr.docChanged) || transactions.some((tr) => tr.getMeta(fromPage) === true || isHistoryTransaction(tr))) return null;
      const steps = transactions.flatMap((tr) => tr.steps);
      const maps = steps.map((step) => step.getMap());
      const all = new Mapping(maps);
      const range = { from: Infinity, to: 0 };
      const was = { from: Infinity, to: 0 };
      steps.forEach((step, index) => {
        /** A step on marks too has these, and moves nothing. */
        const { from, to } = step as { from?: number; to?: number };
        if (from === undefined || to === undefined) return;
        const on = all.slice(index);
        const back = all.slice(0, index).invert();
        range.from = Math.min(range.from, on.map(from, -1));
        range.to = Math.max(range.to, on.map(to, 1));
        was.from = Math.min(was.from, back.map(from, -1));
        was.to = Math.max(was.to, back.map(to, 1));
      });
      if (range.from > range.to) return null;
      const here = countIn(now.doc, range.from, range.to);
      if (here.size === 0) return null;
      const had = countIn(old, was.from, was.to);
      const more = [...here].filter(([key, count]) => count > (had.get(key) ?? 0)).map(([key]) => key);
      if (more.length === 0) return null;
      const before = countOf(placesOf(old));
      const places = placesOf(now.doc);
      /** The blocks that were there, by their places: one that is copied and put in whole is the same node twice. */
      const kept = new Set<number>();
      old.forEach((block, offset) => {
        const at = all.map(offset, 1);
        if (now.doc.nodeAt(at) === block) kept.add(at);
      });
      const { tr } = now;
      for (const key of more) {
        const its = places.filter((place) => place.key === key);
        const isWord = ({ node, mark }: Place): number => (mark === undefined && node.isTextblock && node.content.size === 0 && !key.startsWith('<!--') ? 0 : 1);
        const over = its
          .filter(({ top }) => !kept.has(top))
          .reverse()
          .sort((one, other) => isWord(one) - isWord(other))
          .slice(0, Math.max(0, its.length - Math.max(1, before.get(key) ?? 0)));
        /** Each is as long after as before, so every place stays where it is. */
        for (const { mark, from, to } of over) {
          if (mark === undefined) {
            const node = tr.doc.nodeAt(from)!;
            tr.setNodeMarkup(from, null, { ...node.attrs, own: without(ownOf(node.attrs)!, key) });
            continue;
          }
          const words: ProseNode[] = [];
          tr.doc.nodesBetween(from, to, (node) => {
            if (node.isInline) words.push(node.mark(node.marks.map((each) => (each.type === mark.type && keysOf(ownOf(each.attrs) ?? NONE).includes(key) ? each.type.create({ ...each.attrs, own: without(ownOf(each.attrs)!, key) }) : each))));
          });
          tr.replaceWith(from, to, words);
        }
      }
      if (!tr.docChanged) return null;
      return tr.setSelection(now.selection.getBookmark().resolve(tr.doc)).setStoredMarks(now.storedMarks);
    },
  });
