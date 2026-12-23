/**
 * **What a page wrote on the textarea, beside what is typed**: the difference between two documents, moved past the changes made meanwhile, and put in
 * as a step of its own. Pure: it knows no view and no textarea.
 */
import { Slice } from 'prosemirror-model';
import type { Attrs, Node as ProseNode } from 'prosemirror-model';
import { Selection } from 'prosemirror-state';
import type { EditorState, Transaction } from 'prosemirror-state';
import type { Mapping } from 'prosemirror-transform';

/** One replacement on a document, what was typed on it since the page wrote, as places in it, and the document's own attributes that are others now. */
export type PageChange = { from: number; to: number; slice: Slice; typed: readonly (readonly [from: number, to: number])[]; whole?: Attrs };

/**
 * The smallest replacement that makes `now` of `doc`; null where they are the same. It is one: of two far edits it holds what is between them too. The
 * two documents are the same before it and after it, so it fits as it is, also where it begins and ends at other depths (a test over 6,000 edits).
 */
export const pageChange = (doc: ProseNode, now: ProseNode): PageChange | null => {
  const from = doc.content.findDiffStart(now.content);
  const others = Object.entries(now.attrs).filter(([name, value]) => doc.attrs[name] !== value);
  const whole = others.length === 0 ? null : { whole: Object.fromEntries(others) };
  if (from === null) return whole === null ? null : { from: 0, to: 0, slice: Slice.empty, typed: [], ...whole };
  let { a, b } = doc.content.findDiffEnd(now.content) as { a: number; b: number };
  /** Repeated text is found from both ends. */
  const over = from - Math.min(a, b);
  if (over > 0) [a, b] = [a + over, b + over];
  return { from, to: a, slice: now.slice(from, b), typed: [], ...whole };
};

/** The same change after `mapping`. What was typed at its edge stays outside it. */
export const past = ({ from, to, slice, typed, ...rest }: PageChange, mapping: Mapping): PageChange => {
  const start = mapping.map(from, 1);
  const ranges = typed.map(([a, b]): [number, number] => [mapping.map(a, -1), mapping.map(b, 1)]);
  mapping.maps.forEach((map, index) => {
    const rest = mapping.slice(index + 1);
    map.forEach((_from, _to, a, b) => void ranges.push([rest.map(a, -1), rest.map(b, 1)]));
  });
  ranges.sort((one, other) => one[0] - other[0]);
  /** Letters typed one after another are one range. */
  const joined: [number, number][] = [];
  for (const [a, b] of ranges) {
    const last = joined[joined.length - 1];
    if (last !== undefined && a <= last[1]) last[1] = Math.max(last[1], b);
    else joined.push([a, b]);
  }
  return { from: start, to: Math.max(start, mapping.map(to, -1)), slice, typed: joined.filter(([a, b]) => a < b), ...rest };
};

/** The change as a transaction on `state`. What was typed inside what the page replaced comes after it, and the caret with it. */
export const putIn = (state: EditorState, { from, to, slice, typed, whole = {} }: PageChange): Transaction => {
  const { selection, tr } = state;
  const inside = typed.filter(([a, b]) => a >= from && b <= to).map(([a, b]) => state.doc.slice(a, b));
  tr.replace(from, to, slice);
  for (const [name, value] of Object.entries(whole)) tr.setDocAttribute(name, value);
  /** In its last words, where it is whole blocks. */
  let end = Selection.near(tr.doc.resolve(tr.mapping.map(to, 1)), -1).to;
  for (const content of inside) {
    const { size } = tr.doc.content;
    tr.replace(end, end, content);
    end += tr.doc.content.size - size;
  }
  if (inside.length > 0) tr.setSelection(Selection.near(tr.doc.resolve(end), -1));
  /** As long as before (a page that writes in capitals): the caret keeps its place in it. */
  else if (selection.empty && slice.size === to - from && selection.from > from && selection.from < to) tr.setSelection(Selection.near(tr.doc.resolve(selection.from)));
  return tr;
};
