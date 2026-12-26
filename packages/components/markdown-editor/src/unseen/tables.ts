/** **The table that is typed in as a table**, an entry of its own: asked for the first time the text has one, so a page without pays nothing. Without it a table is its text at the caret. */
import { syntaxTree } from '@codemirror/language';
import { Compartment } from '@codemirror/state';
import type { Extension } from '@codemirror/state';
import { ViewPlugin } from '@codemirror/view';
import type { EditorView } from '@codemirror/view';
import type { Tree } from '@lezer/common';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import type { Given } from '../live/live.js';

const entry = () => import('@vera-components/markdown-editor/cells');

/** The line of dashes of a table, if there is a bar in the line over it. */
const DASHES = /^ {0,3}[|:-][ \t|:-]*$/gm;
export const hasTable = (text: string): boolean => [...text.matchAll(DASHES)].some(({ index }) => index > 0 && text.slice(text.lastIndexOf('\n', index - 2) + 1, index).includes('|'));
/** The most to wait for it, ms: past that the editor opens without, and the table is drawn anew when it comes. */
const MOST = 300;
/** Asks for the entry before the editor is drawn, where the text has a table: drawn after it, the page under the editor moved by 46 pixels. */
export const tablesReady = async (text: string): Promise<void> => {
  if (!hasTable(text.replace(/\r\n?/g, '\n'))) return;
  /** One that does not load is told of by `tables`. */
  await Promise.race([entry().catch(() => {}), new Promise((resolve) => setTimeout(resolve, MOST))]);
};

export const tables = (given: Given): Extension => {
  const place = new Compartment();
  const loader = ViewPlugin.define((view: EditorView) => {
    let isDone = false;
    /** The mode was left, or the editor, before the entry was there. */
    let isGone = false;
    let last: Tree | undefined;
    const look = (): void => {
      const tree = syntaxTree(view.state);
      if (isDone || tree === last) return;
      last = tree;
      if (tree.topNode.getChild('Table') === null) return;
      isDone = true;
      entry().then(
        ({ cells }) => {
          const arrive = (): void => {
            if (isGone) return;
            /** Lines drawn anew under a word an input method is writing would end it. */
            if (view.composing) return void view.contentDOM.addEventListener('compositionend', () => setTimeout(arrive, 100), { once: true });
            view.dispatch({ effects: place.reconfigure(cells(given)) });
            /** Set again where it stands, by the rules that came: behind a row's last bar there is no place now. */
            view.dispatch({ selection: view.state.selection });
          };
          arrive();
        },
        (error) => {
          if (__DEV__) console.warn(diagnostic('markdown-editor', 'the table entry', 'markdown-editor-no-cells', __DEV__ && PROSE['markdown-editor-no-cells'](String(error))));
        },
      );
    };
    look();
    return { update: look, destroy: () => void (isGone = true) };
  });
  return [place.of([]), loader];
};
