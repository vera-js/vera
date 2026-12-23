/** **The live editor in an element**, for an entry a page calls beside it: they share CodeMirror and nothing of ours. Null before it is there. */
import { EditorView } from '@codemirror/view';
import type { TextRange } from './merge.js';

export const viewIn = (editor: Element): EditorView | null => {
  const dom = editor.querySelector<HTMLElement>('[data-vera-part="editor"]');
  return dom && EditorView.findFromDOM(dom);
};

/** The places a page gave as whole ones within a text so long, since it may pass on what an assistant wrote; null where one is no number. */
export const placesIn = ({ from, to }: TextRange, length: number): TextRange | null => {
  if (!Number.isFinite(from) || !Number.isFinite(to)) return null;
  const start = Math.max(0, Math.min(Math.trunc(from), length));
  return { from: start, to: Math.max(start, Math.min(Math.trunc(to), length)) };
};
