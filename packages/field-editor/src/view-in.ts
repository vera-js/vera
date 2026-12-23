/** **The live editor in an element**, for an entry a page calls beside it: they share CodeMirror and nothing of ours. Null before it is there. */
import { EditorView } from '@codemirror/view';

export const viewIn = (editor: Element): EditorView | null => {
  const dom = editor.querySelector<HTMLElement>('[data-vera-part="editor"]');
  return dom && EditorView.findFromDOM(dom);
};
