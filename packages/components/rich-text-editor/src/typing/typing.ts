/**
 * **Markdown as you type**, as Notion, Gutenberg and Google Docs answer it: at the start of a paragraph, `# ` to `###### ` make a heading,
 * `> ` a quote, `- `, `* ` or `+ ` a bulleted list, `1. ` a numbered list from that number, three backticks a code block and `---` a divider;
 * inside text, `**bold**`, `*italic*` or `_italic_`, `~~struck~~` and `` `code` `` take the mark as the closing character is typed. Backspace
 * right after one gives back the characters as typed, so a `#` meant as a `#` costs one key.
 *
 * A plugin in its own entry, so its dependency (`prosemirror-inputrules`) is only on the pages that ask for it. Nothing fires inside a code
 * block, where the characters are the text. Each rule finds its node or mark in the editor's schema when it fires, so a rule for something the
 * editor does not have (a page's plugin list without lists) is typed text.
 */
import { InputRule, inputRules, undoInputRule } from 'prosemirror-inputrules';
import type { Attrs } from 'prosemirror-model';
import type { EditorState, Transaction } from 'prosemirror-state';
import { canJoin, findWrapping } from 'prosemirror-transform';
import type { RichTextPlugin } from '../element.js';

/** At the start of a textblock, the block becomes `name`'s kind, where its parent can hold one, with what is the page's own on it (`own`). */
const block = (pattern: RegExp, name: string, attrs?: (match: RegExpMatchArray) => Attrs): InputRule =>
  new InputRule(pattern, (state, match, start, end) => {
    const type = state.schema.nodes[name];
    const $start = state.doc.resolve(start);
    if (type === undefined || !$start.node(-1).canReplaceWith($start.index(-1), $start.indexAfter(-1), type)) return null;
    return state.tr.delete(start, end).setBlockType(start, start, type, (node) => ({ ...attrs?.(match), own: node.attrs['own'] as unknown }));
  });

/**
 * At the start of a textblock, the block is wrapped in `name` (a quote, a list); a list typed right after one of its own kind joins it, a
 * numbered one only where its number continues the list above.
 */
const wrap = (pattern: RegExp, name: string, attrs?: (match: RegExpMatchArray) => Attrs): InputRule =>
  new InputRule(pattern, (state, match, start, end) => {
    const type = state.schema.nodes[name];
    if (type === undefined) return null;
    const given = attrs?.(match);
    const tr = state.tr.delete(start, end);
    const range = tr.doc.resolve(start).blockRange();
    const wrapping = range && findWrapping(range, type, given);
    if (!range || !wrapping) return null;
    tr.wrap(range, wrapping);
    const above = tr.doc.resolve(start - 1).nodeBefore;
    const continues = given === undefined || (above !== null && above.childCount + (above.attrs['start'] as number) === given['start']);
    if (name !== 'quote' && above?.type === type && continues && canJoin(tr.doc, start - 1)) tr.join(start - 1);
    return tr;
  });

/**
 * `mark` around text typed just now: the closing run's last character is the one being typed, so it is never written; the rest of both runs
 * goes, and what is typed next is plain. The character before the opening run must not be a letter or a digit, so `2*3*4` and snake_case
 * stay as typed.
 */
const inline = (pattern: RegExp, name: string, size: number): InputRule =>
  new InputRule(pattern, (state: EditorState, match, start, end): Transaction | null => {
    const type = state.schema.marks[name];
    if (type === undefined) return null;
    const from = start + match[1].length;
    const length = match[2].length;
    return state.tr
      .delete(from + size + length, end)
      .delete(from, from + size)
      .addMark(from, from + length, type.create())
      .removeStoredMark(type);
  });

/** One run of `c` (`size` long) around text that neither starts nor ends with a space, after a start of line or a non-word character. */
const around = (c: string, size: number): RegExp => {
  const e = c.replace(/[*~`]/g, '\\$&');
  const run = e.repeat(size);
  return new RegExp(`(^|[^\\w${e}])${run}([^\\s${e}](?:[^${e}]*[^\\s${e}])?)${run}$`);
};

const RULES = [
  block(/^(#{1,6})\s$/, 'heading', (match) => ({ level: match[1].length })),
  wrap(/^>\s$/, 'quote'),
  wrap(/^[-*+]\s$/, 'bullet_list'),
  wrap(/^(\d+)\.\s$/, 'ordered_list', (match) => ({ start: Number(match[1]) })),
  block(/^```$/, 'code_block'),
  new InputRule(/^---$/, (state, _match, start, end) => {
    const divider = state.schema.nodes['divider'];
    const $start = state.doc.resolve(start);
    /** A top-level paragraph holding only the dashes: text after the caret would go with the paragraph, so then they stay dashes. */
    if (divider === undefined || $start.parent.type.name !== 'paragraph' || $start.depth !== 1 || $start.parent.content.size !== end - start) return null;
    /** The paragraph becomes the divider and an empty paragraph after it, where the caret goes. */
    return state.tr.replaceWith($start.before(), $start.after(), [divider.create(), state.schema.nodes['paragraph'].create()]);
  }),
  inline(around('*', 2), 'strong', 2),
  inline(around('*', 1), 'em', 1),
  inline(around('_', 1), 'em', 1),
  inline(around('~', 2), 'strike', 2),
  inline(around('`', 1), 'code', 1),
];

/** Markdown as you type, for the editor it is given to. */
export const typing = (): RichTextPlugin => ({
  name: 'typing',
  commands: { 'undo-typing': () => undoInputRule },
  keys: { Backspace: 'undo-typing' },
  proseMirror: [inputRules({ rules: RULES })],
});
