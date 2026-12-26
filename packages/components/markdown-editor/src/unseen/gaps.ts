/**
 * **The empty line between two paragraphs is a gap**, for `symbols="never"`: drawn low, and never a place for the caret. The first empty line under words is one, where
 * something follows it, and the last one over words where there is a line left between to stand on. So a text with more of them shows them, and is saved as it is.
 */
import { syntaxTree } from '@codemirror/language';
import type { EditorState } from '@codemirror/state';
import type { SyntaxNode } from '@lezer/common';
import { frontOf } from '../markdown-editor/lines.js';

/** What a quote's line begins with. */
export const quoteOf = (text: string): string => /^(?: {0,3}>)*(?: |$)?/.exec(text)![0].replace(/^ $/, '');
export const isEmpty = (text: string): boolean => text.slice(quoteOf(text).length).trim() === '';

/** Where the front matter ends; 0 with none. Its text is no Markdown. */
export const frontAt = ({ doc }: EditorState): number => (doc.lines > 2 && doc.line(1).text.startsWith('---') ? frontOf(doc.toString()) : 0);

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
