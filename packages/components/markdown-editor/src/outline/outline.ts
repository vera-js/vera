/**
 * `./outline`: a list of the text's headings, written into a nav the page owns and kept current, with the heading the caret is under marked `aria-current="location"`. A
 * press on one puts the caret on its line, at the top of what is seen, and focus in the editor.
 *
 *   editor.plugins = [outline(document.querySelector('#outline'))];
 *
 * Its commands `section-up` and `section-down` take a heading with all that is under it past its neighbor.
 */
import type { Extension } from '@codemirror/state';
import { outlineList } from '@verajs/components-utils';
import type { MarkdownPlugin } from '../types.js';
import { headingsOf, movedSection } from './headings.js';

/** The words of `outline()`. */
export type OutlineOptions = {
  /** The words an empty heading's item says, so its row is not blank. */
  empty?: string;
};

/** Beside the heading that was gone to, above it. */
const MARGIN = 8;

export const outline = (nav: HTMLElement, { empty = 'Empty heading' }: OutlineOptions = {}): MarkdownPlugin => ({
  name: 'outline',
  commands: { 'section-up': (state) => movedSection(state, true), 'section-down': (state) => movedSection(state, false) },
  extensions: async (): Promise<Extension> => {
    const { EditorView, ViewPlugin } = await import('@codemirror/view');
    return ViewPlugin.define((view) => {
      const win = nav.ownerDocument.defaultView as Window;
      const list = outlineList(nav, empty, ({ at }) => {
        view.focus();
        view.dispatch({ selection: { anchor: at }, effects: EditorView.scrollIntoView(at, { y: 'start', yMargin: MARGIN }) });
      });
      let headings = headingsOf(view.state.doc.toString());
      let frame = 0;
      /** The heading's own line is under it from its first place on. */
      const mark = (): void => list.set(headings, view.state.selection.main.head + 1);
      /** Once a frame, however many letters came in it: the whole text is read. */
      const read = (): void => {
        frame = 0;
        headings = headingsOf(view.state.doc.toString());
        mark();
      };
      mark();
      return {
        update: ({ docChanged, selectionSet }) => {
          if (docChanged) frame ||= win.requestAnimationFrame(read);
          else if (selectionSet && frame === 0) mark();
        },
        destroy: () => {
          win.cancelAnimationFrame(frame);
          list.release();
        },
      };
    });
  },
});
