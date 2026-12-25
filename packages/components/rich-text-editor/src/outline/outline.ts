/**
 * `./outline`: a list of the document's headings, written into a nav the page owns and kept current, with the heading the caret is under
 * marked `aria-current="location"`. A press on one puts the caret at its start, in view, and focus in the editor.
 *
 *   editor.plugins = [outline(document.querySelector('#outline'))];
 *
 * The nav can be anywhere: beside the editor, in a sidebar, in a drawer. Its items are buttons, not links: there is no address to go to, so
 * a link would offer a new tab of nothing. The list is written only when the headings' levels or words change, so typing in a paragraph
 * writes nothing, and the current mark only when it moves. At the end the nav is given back as it was found.
 */
import { outlineList } from '@verajs/components-utils';
import type { OutlineHeading } from '@verajs/components-utils';
import { Plugin, TextSelection } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import type { RichTextPlugin } from '../types.js';

/** The words of `outline()`. */
export type OutlineOptions = {
  /** The words an empty heading's item says, so its row is not blank. */
  empty?: string;
};

/** The document's headings in order, top level and inside quotes and lists alike; a textblock's insides are not walked. */
const headingsOf = (view: EditorView): OutlineHeading[] => {
  const found: OutlineHeading[] = [];
  view.state.doc.descendants((node, at) => {
    if (node.type.name === 'heading') found.push({ at, level: node.attrs.level as number, text: node.textContent });
    return !node.isTextblock;
  });
  return found;
};

export const outline = (nav: HTMLElement, { empty = 'Empty heading' }: OutlineOptions = {}): RichTextPlugin => ({
  name: 'outline',
  proseMirror: [
    new Plugin({
      view: (view) => {
        const list = outlineList(nav, empty, ({ at }) => {
          /** Focus first: ProseMirror scrolls to the selection only while the page's selection is its own, and the press took it. */
          view.focus();
          view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, at + 1)).scrollIntoView());
        });
        let headings = headingsOf(view);
        list.set(headings, view.state.selection.from);
        return {
          update: (updated, previous) => {
            if (!updated.state.doc.eq(previous.doc)) headings = headingsOf(updated);
            list.set(headings, updated.state.selection.from);
          },
          destroy: list.release,
        };
      },
    }),
  ],
});
