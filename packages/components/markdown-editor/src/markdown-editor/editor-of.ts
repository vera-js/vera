import type { EditorView } from '@codemirror/view';

/** The element, by the one method that a plugin's own code asks for here. */
export type Editor = HTMLElement & { format: (name: string, value?: string) => boolean };

/** The editor around a view: a tag of the page's own has the same methods. */
export const editorOf = (view: EditorView): Editor | null => {
  for (let node = view.dom.parentElement; node !== null; node = node.parentElement) if (typeof (node as Partial<Editor>).format === 'function') return node as Editor;
  return null;
};
