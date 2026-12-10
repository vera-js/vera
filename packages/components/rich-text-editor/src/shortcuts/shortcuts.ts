/**
 * **The keyboard shortcuts panel**, as Gutenberg's (Shift+Alt+H) and Google Docs' (Ctrl+/) are: every key the editor answers, ours and every
 * plugin's, read from the same table the keys run from (`keysOf`, by `./live`'s name), so it cannot show a key that does nothing, nor one a
 * page's plugin took from ours under our name. A command is shown where some plugin gives it words (`labels`).
 *
 * Drawn once, when the editor is live, into a `<dialog>` the page gives: the keys cannot change while it lives, and a dialog's open and close
 * events are not on every engine yet. The page opens it as it likes; `Shift-Alt-h` opens it from the text, and closing it puts the focus back
 * in the text. A table, so a screen reader reads each command with its keys; the keys as this platform writes them (⇧⌘Z on Apple's,
 * Ctrl+Shift+Z elsewhere).
 */
import { Plugin } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import { keysOf } from '@vera-components/rich-text-editor/live';
import type { RichTextPlugin } from '../element.js';

/** `shortcuts`' options. */
export type ShortcutsOptions = {
  /** The heads of the table's two columns, in the page's words. */
  columns?: readonly [string, string];
  /** The word between two keys that run the same command, in the page's words. */
  or?: string;
};

const APPLE: Record<string, string> = { Mod: '⌘', Cmd: '⌘', Meta: '⌘', Ctrl: '⌃', Shift: '⇧', Alt: '⌥' };
const OTHER: Record<string, string> = { Mod: 'Ctrl', Cmd: 'Ctrl', Meta: 'Win' };
const APPLE_ORDER: Record<string, number> = { Ctrl: 0, Alt: 1, Shift: 2, Mod: 3, Cmd: 3, Meta: 3 };
const OTHER_ORDER: Record<string, number> = { Mod: 0, Ctrl: 0, Cmd: 0, Meta: 1, Alt: 2, Shift: 3 };
const NAMES: Record<string, string> = { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ' ': 'Space' };
/** The modifiers, then the key: the key may itself be `-` (`Mod--`), so the name is not split on every `-`. */
const KEY = /^((?:(?:Mod|Cmd|Meta|Ctrl|Shift|Alt)-)*)(.+)$/;

/** A key as ProseMirror names it (`Mod-Shift-z`), as this platform writes it: `⇧⌘Z` on Apple's, `Ctrl+Shift+Z` elsewhere. */
export const keyWords = (key: string, apple: boolean): string => {
  const [, held = '', last = key] = KEY.exec(key) ?? [];
  const parts = held.split('-').slice(0, -1);
  const name = NAMES[last] ?? (last.length === 1 ? last.toUpperCase() : last);
  /** In the platform's own order: Apple's menus write ⌃⌥⇧⌘; Windows' and the web's write Ctrl+Alt+Shift. */
  const rank = apple ? APPLE_ORDER : OTHER_ORDER;
  const mods = parts.sort((a, b) => (rank[a] ?? 9) - (rank[b] ?? 9)).map((mod) => (apple ? APPLE : OTHER)[mod] ?? mod);
  return apple ? `${mods.join('')}${name}` : [...mods, name].join('+');
};

/** The shortcuts panel of the editor it is given to, drawn into `dialog`. */
export const shortcuts = (dialog: HTMLDialogElement, { columns = ['Command', 'Keys'], or = 'or' }: ShortcutsOptions = {}): RichTextPlugin => ({
  name: 'shortcuts',
  commands: {
    shortcuts: () => (_state, dispatch) => {
      if (dispatch !== undefined && !dialog.open) dialog.showModal();
      return true;
    },
  },
  keys: { 'Shift-Alt-h': 'shortcuts' },
  labels: { shortcuts: 'Keyboard shortcuts' },
  proseMirror: [
    new Plugin({
      view: (view: EditorView) => {
        const doc = dialog.ownerDocument;
        const apple = /Mac|iPhone|iPad/.test(doc.defaultView?.navigator.platform ?? '');
        const table = doc.createElement('table');
        table.setAttribute('data-vera-part', 'shortcuts-table');
        const head = table.createTHead().insertRow();
        for (const words of columns) head.appendChild(Object.assign(doc.createElement('th'), { scope: 'col', textContent: words }));
        const body = table.createTBody();
        for (const { name, words, keys } of keysOf(view.state)) {
          const row = body.insertRow();
          row.setAttribute('data-command', name);
          row.appendChild(Object.assign(doc.createElement('th'), { scope: 'row', textContent: words }));
          const cell = row.insertCell();
          keys.forEach((key, i) => {
            if (i > 0) cell.append(` ${or} `);
            cell.appendChild(Object.assign(doc.createElement('kbd'), { textContent: keyWords(key, apple) }));
          });
        }
        dialog.setAttribute('data-vera-shortcuts', '');
        dialog.append(table);
        /** Closed, the focus goes back to the text. */
        const onClose = (): void => view.focus();
        dialog.addEventListener('close', onClose);
        return {
          destroy: () => {
            dialog.removeEventListener('close', onClose);
            table.remove();
            dialog.removeAttribute('data-vera-shortcuts');
          },
        };
      },
    }),
  ],
});
