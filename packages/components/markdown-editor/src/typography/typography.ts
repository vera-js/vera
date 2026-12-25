/**
 * **Typographic signs as one types, for a plugin of <vera-markdown-editor>**: the quotes of the text's language, dashes, an ellipsis, an apostrophe. Backspace
 * right after one gives back what was typed, and it stays.
 *
 * It is asked as the editor hears a letter typed, so a paste, a script, an undo and an input method's composition never come here. The typed sign goes in
 * first and becomes the other in a second change: an undo step of its own, and one `input` for the form.
 */
import { isolateHistory } from '@codemirror/commands';
import { Prec, StateEffect, StateField } from '@codemirror/state';
import type { Extension } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import type { Command } from '@codemirror/view';
import { languageOf } from '@verajs/components-utils';
import type { MarkdownPlugin } from '../types.js';
import { isLiteral } from '../markdown-editor/literal.js';
import { signAt } from './signs.js';
import type { TypographyOptions } from './signs.js';

export type { TypographyOptions } from './signs.js';
export type { TypographyQuotes } from '../types.js';

type Known = {
  /** The last sign that was written for others. `fresh` until anything else is done. */
  made: { from: number; typed: string; insert: string; fresh: boolean } | null;
  /** One that was given back stays: where it begins, and what was typed. */
  kept: { from: number; typed: string } | null;
};
const NOTHING: Known = { made: null, kept: null };
/** The most characters after a sign that can still say it was another one: `'90` and a digit. */
const REACH = 4;

const known = StateEffect.define<Known>();
const KNOWN = StateField.define<Known>({
  create: () => NOTHING,
  update(value, transaction) {
    for (const effect of transaction.effects) if (effect.is(known)) return effect.value;
    const { changes, docChanged, state } = transaction;
    if (value === NOTHING || (!docChanged && transaction.selection === undefined)) return value;
    const { made, kept } = value;
    if (made?.fresh === true && transaction.isUserEvent('undo')) return { made: null, kept: made };
    if (!transaction.isUserEvent('input.type') && !transaction.isUserEvent('delete.backward')) return NOTHING;
    const from = made === null ? 0 : changes.mapPos(made.from, 1);
    return {
      made: made !== null && state.sliceDoc(from, from + made.insert.length) === made.insert ? { ...made, from, fresh: false } : null,
      kept: kept && { ...kept, from: changes.mapPos(kept.from, -1) },
    };
  },
});

const giveBack: Command = ({ state, dispatch }) => {
  const { made } = state.field(KNOWN);
  const { main } = state.selection;
  if (made?.fresh !== true || made.insert === made.typed || state.readOnly || !main.empty) return false;
  const { from, typed, insert } = made;
  /** There is room for it under a `maxlength`: it was there a moment ago. */
  dispatch({
    changes: { from, to: from + insert.length, insert: typed },
    selection: { anchor: from + typed.length },
    effects: known.of({ made: null, kept: made }),
    annotations: isolateHistory.of('full'),
    userEvent: 'input.typography',
    scrollIntoView: true,
  });
  return true;
};

const typing = (options: TypographyOptions): Extension => {
  /** What a sign ends with: any other letter is let by at once. */
  const ends = new Set(['"', "'", '-', '.', ...Object.keys(options.replace ?? {}).map((typed) => [...typed].at(-1))]);
  return EditorView.inputHandler.of((view, from, to, text, insert) => {
    const { state } = view;
    const { main, ranges } = state.selection;
    if (view.compositionStarted || state.readOnly || ranges.length > 1 || main.from !== from || main.to !== to) return false;
    const { made: last, kept } = state.field(KNOWN);
    const line = state.doc.lineAt(from);
    const near = last !== null && last.from >= line.from && from - last.from <= REACH + last.insert.length;
    if (!ends.has(text) && !near) return false;
    const made = near ? { at: last.from - line.from, to: last.from - line.from + last.insert.length, typed: last.typed } : null;
    const sign = signAt(state.sliceDoc(line.from, from) + text, made, languageOf(view.contentDOM), options);
    if (sign === null) return false;
    const { typed, insert: written } = sign;
    const start = line.from + sign.at;
    if (kept?.from === start && kept.typed[0] === typed[0]) return false;
    /** As typed first, with a sign before it taken back where the two become one. */
    const first =
      state.sliceDoc(start, from) + text === typed
        ? insert()
        : state.update({ changes: { from: start, to, insert: typed }, selection: { anchor: start + typed.length }, userEvent: 'input.type', scrollIntoView: true });
    if (!first.docChanged || first.isUserEvent('input.type.compose') || isLiteral(first.state, start)) return false;
    const effects = known.of({ made: { from: start, typed, insert: written, fresh: true }, kept: null });
    const second = first.state.update(
      written === typed
        ? { effects }
        : {
            changes: { from: start, to: start + typed.length, insert: written },
            selection: { anchor: start + written.length },
            effects,
            annotations: isolateHistory.of('full'),
            userEvent: 'input.typography',
            scrollIntoView: true,
          },
    );
    /** One update, so one `input`. Without the second where the text is full. */
    view.dispatch(written === typed || second.docChanged ? [first, second] : [first]);
    return true;
  });
};

/** `editor.plugins = [typography()]`, or `[typography({ dashes: false, replace: { '->': '→' } })]`. */
export const typography = (options: TypographyOptions = {}): MarkdownPlugin & Required<Pick<MarkdownPlugin, 'extensions'>> => ({
  name: 'typography',
  extensions: () => [KNOWN, typing(options), Prec.high(keymap.of([{ key: 'Backspace', run: giveBack }]))],
});
