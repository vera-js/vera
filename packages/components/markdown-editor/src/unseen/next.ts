/**
 * **Bold, italic and strikethrough for what is typed next**, for `symbols="never"`: a press with nothing chosen and the caret in no word. Markdown has no sign for a look
 * with no words in it, so it is kept here until there is a letter, which gets it by the command itself.
 */
import { syntaxTree } from '@codemirror/language';
import { ChangeSet, EditorState, StateEffect, StateField } from '@codemirror/state';
import type { Extension, TransactionSpec } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import type { SyntaxNode } from '@lezer/common';
import type { Given } from '../live/live.js';
import { placeIn } from './place.js';
import type { EmphasisKind, NextLooks } from '../types.js';

const NODE: Record<string, EmphasisKind> = { StrongEmphasis: 'bold', Emphasis: 'italic', Strikethrough: 'strike' };
const LETTER = /[\p{L}\p{N}\p{M}]/u;
/** The looks a place is in; at an edge, those of the letter before it with -1. */
const looksAt = (state: EditorState, at: number, side: -1 | 0): Set<EmphasisKind> => {
  const found = new Set<EmphasisKind>();
  for (let node: SyntaxNode | null = syntaxTree(state).resolveInner(at, side); node !== null; node = node.parent) if (NODE[node.name] !== undefined) found.add(NODE[node.name]);
  return found;
};

type Wanted = {
  looks: Partial<Record<EmphasisKind, boolean>>;
  /** Where an input method began to write: it is not disturbed, and what it wrote gets them when it is done. */
  from: number | null;
};
const wants = StateEffect.define<Wanted | null>();
const WANTED = StateField.define<Wanted | null>({
  create: () => null,
  update: (was, transaction) => {
    const { effects, docChanged, selection, changes, startState } = transaction;
    const effect = effects.find((each) => each.is(wants));
    if (effect !== undefined) return effect.value as Wanted | null;
    if (was === null || (!docChanged && selection === undefined)) return was;
    if (!docChanged) return null;
    if (was.from !== null || transaction.isUserEvent('input.type.compose')) return { ...was, from: changes.mapPos(was.from ?? startState.selection.main.from, -1) };
    /** Over a space and Enter it goes on. */
    let isSpace = transaction.isUserEvent('input');
    changes.iterChanges((_from, _to, _start, _end, inserted) => void (isSpace &&= inserted.length > 0 && inserted.toString().trim() === ''));
    return isSpace ? was : null;
  },
});

/** `past`: the places on the two sides of the signs at the caret. `placeOf`: where the next letter goes. */
export const nextLooks = (given: Given, past: (state: EditorState, at: number, forward: boolean) => number, placeOf: (state: EditorState) => number): Extension => {
  const { restyle, looks: facet } = given;
  const own: NextLooks = {
    place: (state, markdown, plain) => placeIn(state, markdown, plain, given, past),
    isBetween: (state) => {
      const { main, ranges } = state.selection;
      if (!main.empty || ranges.length > 1) return false;
      for (let node: SyntaxNode | null = syntaxTree(state).resolveInner(main.head, 0); node !== null; node = node.parent) if (/Code/.test(node.name)) return false;
      const [before, after] = [past(state, main.head, false), past(state, main.head, true)];
      return !(LETTER.test(state.sliceDoc(before - 1, before)) && LETTER.test(state.sliceDoc(after, after + 1)));
    },
    on: (state) => {
      const on = looksAt(state, placeOf(state), 0);
      for (const [kind, isOn] of Object.entries(state.field(WANTED)?.looks ?? {}) as [EmphasisKind, boolean][]) on[isOn ? 'add' : 'delete'](kind);
      return on;
    },
    toggle: (view, kind) => {
      const { state } = view;
      view.dispatch({ effects: wants.of({ looks: { ...state.field(WANTED)?.looks, [kind]: !own.on(state).has(kind) }, from: null }) });
    },
  };
  /** The looks given to the words from `from` to `to`; null where they have them. */
  const styled = (state: EditorState, { looks }: Wanted, from: number, to: number): { changes: ChangeSet; select: [number, number] } | null => {
    const has = looksAt(state, to, -1);
    let text = state.doc.toString();
    let changes = ChangeSet.empty(text.length);
    for (const [kind, isOn] of Object.entries(looks) as [EmphasisKind, boolean][]) {
      const change = has.has(kind) === isOn ? null : restyle(kind, { text, from, to });
      if (change === null) continue;
      changes = changes.compose(ChangeSet.of({ from: change.from, to: change.to, insert: change.insert }, text.length));
      text = text.slice(0, change.from) + change.insert + text.slice(change.to);
      [from, to] = change.select;
    }
    return changes.empty ? null : { changes, select: [from, to] };
  };
  return [
    WANTED,
    facet.of(own),
    /** After the rules beside the signs, over what they made of the letter. */
    EditorState.transactionFilter.of((transaction): TransactionSpec | readonly TransactionSpec[] => {
      const { startState, docChanged, newSelection } = transaction;
      const wanted = startState.field(WANTED);
      if (wanted === null || wanted.from !== null || !docChanged || !transaction.isUserEvent('input.type') || transaction.isUserEvent('input.type.compose')) return transaction;
      const { head } = newSelection.main;
      const start = transaction.changes.mapPos(placeOf(startState), -1);
      const typed = transaction.newDoc.sliceString(start, head);
      const words = typed.trimStart();
      if (words.trim() === '') return transaction;
      const made = styled(transaction.state, wanted, start + typed.length - words.length, head);
      return made === null ? transaction : [transaction, { changes: made.changes, selection: { anchor: made.select[1] }, sequential: true }];
    }),
    EditorView.domEventHandlers({
      compositionend: (_event, view) => {
        /** Once the editor has read what was written. */
        setTimeout(() => {
          const wanted = view.state.field(WANTED, false);
          if (wanted == null || wanted.from === null || view.composing) return;
          const { head } = view.state.selection.main;
          const words = view.state.sliceDoc(wanted.from, head).trimEnd();
          const made = words.trim() === '' ? null : styled(view.state, wanted, wanted.from, wanted.from + words.length);
          view.dispatch({ ...(made !== null && { changes: made.changes, selection: { anchor: wanted.from + words.length === head ? made.select[1] : made.changes.mapPos(head, 1) } }), effects: wants.of(null) });
        }, 30);
        return false;
      },
    }),
  ];
};
