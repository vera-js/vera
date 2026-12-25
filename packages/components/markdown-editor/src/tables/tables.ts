/**
 * `./tables`: commands for the table the caret is in, by a plugin of `<vera-markdown-editor>`. The buttons are the page's, in the element, by command name; one that
 * has `aria-pressed` or `aria-disabled` is kept current.
 *
 *   editor.plugins = [tableTools()];
 */
import type { Extension } from '@codemirror/state';
import type { EditorView, PluginValue } from '@codemirror/view';
import type { Tree } from '@lezer/common';
import { borrow } from '@verajs/components-utils';
import type { MarkdownPlugin } from '../types.js';
import { controlsOf, hostOf } from '../markdown-editor/host-of.js';
import { canEdit, editedTable, isOn, TABLE_COMMANDS, tableAt } from './table-edits.js';
import type { TableCommand, TreeOf } from './table-edits.js';

/** The longest the text may be read for the buttons in one frame. */
const MOST = 20;

/** Writes what the caret's place says of each command on the page's buttons, once a frame. */
const telling = (view: EditorView, treeOf: TreeOf): PluginValue => {
  const win = view.dom.ownerDocument.defaultView as Window;
  const lent = borrow();
  let frame = 0;
  const tell = (): void => {
    frame = 0;
    const host = hostOf(view);
    const its = controlsOf(host);
    if (host === null || its === undefined) return;
    const { command, around } = its;
    const buttons = [...host.querySelectorAll(`[${command}]:is([aria-pressed],[aria-disabled])`)].filter(
      (button) => TABLE_COMMANDS.includes(button.getAttribute(command) as TableCommand) && button.closest(around) === host,
    );
    if (buttons.length === 0) return;
    const { from, to } = view.state.selection.main;
    const table = tableAt({ text: view.state.doc.toString(), from, to }, treeOf);
    for (const button of buttons) {
      const name = button.getAttribute(command) as TableCommand;
      if (button.hasAttribute('aria-pressed')) lent.write(button, 'aria-pressed', String(isOn(table, name)));
      if (button.hasAttribute('aria-disabled')) lent.write(button, 'aria-disabled', String(!canEdit(table, name)));
    }
  };
  const later = (): void => {
    if (frame === 0) frame = win.requestAnimationFrame(tell);
  };
  later();
  return {
    /** Not a scroll: a letter, a caret move, or the text read further. */
    update: ({ transactions }) => {
      if (transactions.length > 0) later();
    },
    destroy: () => {
      win.cancelAnimationFrame(frame);
      lent.giveBack();
    },
  };
};

/** The plugin: `editor.plugins = [tableTools()]`, before the live editor loads. CodeMirror comes with the editor, not with this. */
export const tableTools = (): MarkdownPlugin => {
  /** The editor's own language. A command is given a text and no editor, and one plugin may serve several. */
  let parse: ((text: string) => Tree) | null = null;
  return {
    name: 'table-tools',
    commands: Object.fromEntries(TABLE_COMMANDS.map((name) => [name, (state) => parse && editedTable(state, name, (upto) => parse!(state.text.slice(0, upto)))])),
    extensions: async (): Promise<Extension> => {
      const [{ ViewPlugin }, { ensureSyntaxTree }, { markdownLanguage }] = await Promise.all([import('@codemirror/view'), import('@codemirror/language'), import('@codemirror/lang-markdown')]);
      parse = (text) => markdownLanguage.parser.parse(text);
      return ViewPlugin.define((view) => telling(view, (upto) => ensureSyntaxTree(view.state, upto, MOST)));
    },
  };
};
