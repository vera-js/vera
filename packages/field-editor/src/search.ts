/**
 * **Find and replace in the editors' text, by CodeMirror's own panel**, on the shared tokens. An entry of its own: an editor without it never loads
 * CodeMirror's search. The browser's own find sees only the lines that are drawn.
 */
import { openSearchPanel, search as panel, searchKeymap } from '@codemirror/search';
import { EditorState } from '@codemirror/state';
import type { Extension } from '@codemirror/state';
import { EditorView, keymap, ViewPlugin } from '@codemirror/view';
import { ACCENT, BORDER, BORDER_CONTROL, FG, FOCUS, HOVER, RADIUS, SURFACE, WARNING } from '@verajs/components-utils';

export type SearchOptions = {
  /** The panel is over the text. Default true. */
  top?: boolean;
  /** The panel's words and what a screen reader is told, in the page's language, each by CodeMirror's own: `{ Find: 'Suchen', next: 'weiter' }`. */
  words?: Record<string, string>;
};

/** A match is told by its outline, so no word on it loses contrast and forced colors keep it. */
const LOOK = {
  '.cm-panels': { color: FG, backgroundColor: SURFACE, borderColor: BORDER },
  '.cm-panel input, .cm-panel button': { font: 'inherit', minHeight: '24px' },
  '.cm-panel .cm-textfield': { color: FG, backgroundColor: SURFACE, border: `1px solid ${BORDER_CONTROL}`, borderRadius: RADIUS },
  '.cm-panel .cm-button': { color: FG, background: HOVER, border: `1px solid ${BORDER_CONTROL}`, borderRadius: RADIUS },
  '.cm-panel button[name=close]': { color: FG, minWidth: '24px' },
  '.cm-panel :is(input, button):focus-visible': { outline: `2px solid ${FOCUS}`, outlineOffset: '1px' },
  '.cm-searchMatch': { backgroundColor: HOVER, outline: `1px solid ${WARNING}` },
  '.cm-searchMatch-selected': { backgroundColor: HOVER, outline: `2px solid ${ACCENT}` },
};

/** The panel is inside the page's form and element, whose listeners mean the textarea: what is typed in the panel is not told to them. */
const quiet = ViewPlugin.define((view) => {
  const stop = (event: Event): void => {
    if ((event.target as Element).closest('.cm-panels') !== null) event.stopPropagation();
  };
  const names = ['input', 'change', 'submit'];
  for (const name of names) view.dom.addEventListener(name, stop);
  return {
    destroy: () => {
      for (const name of names) view.dom.removeEventListener(name, stop);
    },
  };
});

/** For a plugin's `extensions`. Ctrl or Cmd with F opens the panel, G or the third function key goes to the next match, and Escape closes it. */
export const search = ({ top = true, words }: SearchOptions = {}): Extension => [
  panel({ top }),
  keymap.of(searchKeymap),
  quiet,
  EditorView.theme(LOOK),
  words === undefined ? [] : EditorState.phrases.of(words),
];

/** Opens the panel with the focus in it, for a page's own button: a phone has no Ctrl. False before the live editor is there, and in one without `search`. */
export const openSearch = (editor: Element): boolean => {
  const dom = editor.querySelector<HTMLElement>('[data-vera-part="editor"]');
  const view = dom && EditorView.findFromDOM(dom);
  if (!view || view.plugin(quiet) === null) return false;
  openSearchPanel(view);
  /** Asked again, one that is open takes the focus: opening it only selects the words in it. */
  return openSearchPanel(view);
};
