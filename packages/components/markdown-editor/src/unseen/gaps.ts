/**
 * **The empty line between two paragraphs is a gap**, for `symbols="never"`: drawn low, and never a place for the caret. The first empty line under words is one, where
 * something follows it, and the last one over words where there is a line left between to stand on. So a text with more of them shows them, and is saved as it is.
 */
import { syntaxTree } from '@codemirror/language';
import { StateField } from '@codemirror/state';
import type { EditorState, Text } from '@codemirror/state';
import type { SyntaxNode } from '@lezer/common';

/** What a quote's line begins with. */
export const quoteOf = (text: string): string => /^(?: {0,3}>)*(?: |$)?/.exec(text)![0].replace(/^ $/, '');
export const isEmpty = (text: string): boolean => text.slice(quoteOf(text).length).trim() === '';

/** Where the front matter ends: from `---` on the first line, with a `key:` or a comment after it, to the next `---` or `...`. 0 with none. Its text is no Markdown. */
const frontIn = (doc: Text): number => {
  if (doc.lines < 3 || !/^---[ \t]*$/.test(doc.line(1).text) || !/^(?:[^:]+:|#)/.test(doc.line(2).text)) return 0;
  let at = 0;
  for (const text of doc.iterLines(2)) {
    at += text.length + 1;
    if (/^(?:---|\.\.\.)[ \t]*$/.test(text)) return doc.line(1).to + at;
  }
  return 0;
};
/** Read once for each edit, down to its last line. */
export const front = StateField.define<number>({ create: ({ doc }) => frontIn(doc), update: (was, { docChanged, newDoc }) => (docChanged ? frontIn(newDoc) : was) });
export const frontAt = (state: EditorState): number => state.field(front, false) ?? frontIn(state.doc);

/** Where an empty line is a line of the text's own: in code, in HTML and in the front matter. */
export const isRaw = (state: EditorState, at: number): boolean => {
  for (let node: SyntaxNode | null = syntaxTree(state).resolveInner(at, 1); node !== null; node = node.parent) if (/^(?:FencedCode|CodeBlock|HTMLBlock|CommentBlock|ProcessingInstructionBlock)$/.test(node.name)) return true;
  return at < frontAt(state);
};

/** The line the caret is on is none, and counts as words: they may be about to be written, or just taken out. */
export const isGap = (state: EditorState, number: number): boolean => {
  const { doc } = state;
  const { number: own } = doc.lineAt(state.selection.main.head);
  const isEmptyAt = (at: number): boolean => at > 0 && at <= doc.lines && at !== own && isEmpty(doc.line(at).text);
  if (!isEmptyAt(number) || isRaw(state, doc.line(number).from)) return false;
  if (number > 1 && !isEmptyAt(number - 1)) return number < doc.lines;
  if (number === doc.lines || isEmptyAt(number + 1)) return false;
  /** One to stand on is over it: the text's first, or one that is not the first under words. */
  return number > 1 && (number === 2 || isEmptyAt(number - 2));
};
