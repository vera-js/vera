/**
 * **The live editor over the author's textarea**: ProseMirror, with a schema made of the plugins, the HTML written back at each change, and the
 * textarea's own attributes followed. The element loads it by its own bare name, so a page that never shows an editor never pays for it, and one
 * where it cannot load keeps the textarea.
 */
import { closeHistory } from 'prosemirror-history';
import { keymap } from 'prosemirror-keymap';
import { EditorState, TextSelection } from 'prosemirror-state';
import type { Command, Plugin, Transaction } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { tellField, writeField } from '@verajs/components-utils';
import type { LiveField } from '@verajs/components-utils';
import type { RichTextPlugin } from '../element.js';
import { BASE_KEYS, FEATURES, undoing } from './features.js';
import { inserter } from './inserter.js';
import { recentOf } from './recent.js';
import { blockMarks, redraw } from './marks.js';
import { scrollerOf, shownOf } from './scroller.js';
import { floater, type Lend } from './floating.js';
import { tools } from './tools.js';
import { linking } from './linking.js';
import { keyTable } from './key-table.js';
import { uploading } from './image.js';
import { schemaOf } from './schema.js';
import { valueOf } from './value.js';

export { isKept } from './value.js';
/** A block's move, for another entry (the List View) to import by `./live`'s name, so the page loads one copy of the engine. */
export { dropAt, moved } from './features.js';
/** The keys by command, for the shortcuts panel, by the same name. */
export { keysOf, type KeyRow } from './key-table.js';

export type LiveOptions = {
  field: HTMLTextAreaElement;
  /** The element: the gutter's tools let the pointer go only when it leaves it. */
  host: HTMLElement;
  label: string;
  /** The page's, after ours, read once. */
  plugins: readonly RichTextPlugin[];
  /** Whether a text the schema would lose part of may be opened all the same. */
  lossy: () => boolean;
  prompt: () => string;
  /** Asked before a command changes the document: false keeps it from doing so. */
  before: (name: string, value: string | undefined) => boolean;
  /** After each transaction: the toolbar reads what is on. */
  onMove: () => void;
  /** The element's borrow helpers, for the floating toolbar's writes on the page's nodes. */
  lend: Lend;
  /** The page's upload for an image file pasted or dropped, read when one comes: null where the page has none. */
  upload?: (file: File) => Promise<string> | null;
  /** Where the editor keeps its durable preferences (the blocks used last), read when one is read or written: null where the page names none. */
  remember?: () => string | null;
};

export type Live = LiveField & {
  /** The engine's own view, for this package's tests: the element never hands it out. */
  prose: EditorView;
  /** Runs a command by its name; false where none has that name, it had nothing to do, the page refused it, or nothing may be written. */
  format: (name: string, value?: string) => boolean;
  /** Whether `name` is on at the selection, by the plugin that knows; false where none does. */
  isOn: (name: string, value?: string) => boolean;
  /** Whether a plugin has a command of that name. */
  has: (name: string) => boolean;
  /** Draws the placeholder and prompt again. */
  redraw: () => void;
  /**
   * Where the selection is drawn, in viewport pixels: the box around its two ends, or null where nothing is selected, the editor has no focus,
   * or the selection is out of what its scroller shows. Where a floating toolbar goes: in the top layer no pane clips it, so it is shown only
   * while what it is for is seen.
   */
  selectionBox: () => { left: number; right: number; top: number; bottom: number } | null;
  /** The toolbar that floats on the selection now (`toolbar="floating"`), or null for none: placed again, or given back. */
  float: (toolbar: HTMLElement | null) => void;
};

/**
 * On a textarea whose editor was released: its state, for the next one over the same text with the same plugins, so undo goes on. An element that moves
 * to another window, or is taken out and put back, is wired anew. Not over an empty text: a page that clears one textarea for its next entry would have the last one's words
 * brought back. So a text its writer emptied is not brought back after a move.
 */
const KEPT = Symbol();
type Kept = { text: string; state: EditorState; plugins: readonly RichTextPlugin[]; made: ReturnType<typeof schemaOf> };

/** A transaction that came from the textarea, which is not written back to it. */
const FROM_FIELD = 'vera-from-field';

export const createLive = ({ field: textarea, host, label, plugins: given, lossy, prompt, before, onMove, lend, upload = () => null, remember = () => null }: LiveOptions): Live => {
  const field: HTMLTextAreaElement & { [KEPT]?: Kept } = textarea;
  const doc = field.ownerDocument;
  const plugins = [...FEATURES, ...given];
  const last = field[KEPT];
  field[KEPT] = undefined;
  const kept = last !== undefined && last.text === field.value && last.plugins.length === plugins.length && last.plugins.every((plugin, index) => plugin === plugins[index]) ? last : undefined;
  /** What undo holds is of its own schema's kinds. */
  const made = kept?.made ?? schemaOf(plugins);
  const { schema, check, harmless } = made;
  const value = valueOf(schema, check, harmless, lossy, doc);
  /** Thrown here, before anything is drawn, where it would lose part of the text: the textarea stays. */
  const first = kept?.state.doc ?? value.read(field.value);
  /** What was last written to the textarea, as it reads back: a value that is not this is the page's. */
  let written = field.value;
  /** The text when focus last came or went: `change` is told where it differs. */
  let changedSince = field.value;

  /** The last plugin with the name: one that `replaces` comes after what it replaces. */
  const commandOf = (name: string, value?: string): Command | null => {
    for (let i = plugins.length - 1; i >= 0; i--) {
      const { commands } = plugins[i];
      if (commands !== undefined && Object.hasOwn(commands, name)) return commands[name](value);
    }
    return null;
  };
  const isOff = (): boolean => field.readOnly || field.matches(':disabled');
  const run = (name: string, value?: string): boolean => {
    const command = commandOf(name, value);
    if (command === null || isOff()) return false;
    /** Tried first with no dispatch: the page is asked only about a command that would change something. */
    if (!command(view.state, undefined, view) || !before(name, value)) return false;
    return command(view.state, view.dispatch, view);
  };
  /** The later plugin's keys first, so a page's can take one of ours and pass it on by answering false. */
  const keys: Plugin[] = [];
  for (const plugin of [...plugins].reverse()) {
    if (plugin.keys === undefined) continue;
    const bound: Record<string, Command> = {};
    for (const [keyName, name] of Object.entries(plugin.keys)) bound[keyName] = () => run(name);
    keys.push(keymap(bound));
  }

  const attributesOf = (): Record<string, string> => {
    const off = field.matches(':disabled');
    const attributes: Record<string, string> = { 'aria-label': label, 'aria-multiline': 'true', role: 'textbox', spellcheck: String(field.spellcheck), dir: field.dir || 'auto' };
    for (const [name, found] of [
      ['lang', field.lang],
      ['autocapitalize', field.getAttribute('autocapitalize') ?? 'sentences'],
      ['autocorrect', field.getAttribute('autocorrect') ?? 'on'],
      ['enterkeyhint', field.enterKeyHint],
      ['aria-describedby', field.getAttribute('aria-describedby') ?? ''],
      ['aria-required', field.required ? 'true' : ''],
      ['aria-invalid', field.getAttribute('aria-invalid') ?? ''],
      ['aria-readonly', field.readOnly ? 'true' : ''],
      ['aria-disabled', off ? 'true' : ''],
    ])
      if (found !== '') attributes[name] = found;
    return attributes;
  };

  const write = (text: string): void => {
    /** Not by `field.value`: React would ignore the `input` after it. */
    writeField(field, text);
    written = field.value;
  };

  /**
   * The engine needs its text laid out as typed (spaces kept, long words broken), whatever the page's look: so the editable is ours and styled
   * before ProseMirror mounts on it.
   */
  const dom = doc.createElement('div');
  dom.style.whiteSpace = 'pre-wrap';
  dom.style.overflowWrap = 'break-word';
  const working: Plugin[] = [
    /** First: while the list is open, its keys are its own. */
    inserter(
      plugins.flatMap((plugin) => (plugin.insert ?? []).map((item) => ({ ...item, group: item.group ?? plugin.name }))),
      run,
      /*@__NOINLINE__*/ recentOf(doc.defaultView, remember)
    ),
    ...keys,
    keymap(BASE_KEYS),
    ...plugins.flatMap((plugin) => plugin.proseMirror ?? []),
    blockMarks({ placeholder: () => field.placeholder, prompt }),
    tools({ host, run }),
    /*@__NOINLINE__*/ linking({ host, run, lend }),
    /*@__NOINLINE__*/ keyTable(plugins),
    /*@__NOINLINE__*/ uploading({ upload, run }),
  ];
  const view: EditorView = new EditorView({ mount: dom }, {
    /** Undo's plugin is one for all editors, so its state goes on; every other one starts anew. */
    state: kept?.state.reconfigure({ plugins: working }) ?? EditorState.create({ doc: first, schema, plugins: working }),
    attributes: attributesOf,
    editable: () => !isOff(),
    /** The paste is read in a document that loads and runs nothing, with only what is allowed. */
    transformPastedHTML: (html, view) => check.clean(html, view.dom.ownerDocument).innerHTML,
    handleDOMEvents: {
      focus: () => {
        live.adopt();
        changedSince = field.value;
        return false;
      },
      blur: () => {
        /** The textarea's own `change`, at the moment it would fire. */
        if (changedSince !== field.value) tellField(field, 'change');
        changedSince = field.value;
        return false;
      },
    },
    dispatchTransaction(tr: Transaction) {
      view.updateState(view.state.apply(tr));
      if (tr.docChanged && tr.getMeta(FROM_FIELD) !== true) {
        write(value.write(view.state.doc));
        tellField(field, 'input');
      }
      /** A hover or a redraw changes nothing a button says. */
      if (tr.docChanged || tr.selectionSet || tr.storedMarksSet) onMove();
    },
  });

  const floats = /*@__NOINLINE__*/ floater(host, () => live.selectionBox(), lend);
  const live: Live = {
    prose: view,
    view: {
      dom: view.dom,
      scrollDOM: view.dom,
      focus: () => view.focus(),
    },
    set(text) {
      write(text);
      /** What a script wrote is no change of the user's. */
      changedSince = written;
      const read = value.read(text);
      if (read.eq(view.state.doc)) return;
      view.dispatch(closeHistory(view.state.tr.replaceWith(0, view.state.doc.content.size, read.content)).setMeta(FROM_FIELD, true));
    },
    follow: () => {
      view.setProps({ attributes: attributesOf });
      redraw(view);
    },
    adopt() {
      if (field.value !== written) live.set(field.value);
    },
    release: () => {
      floats.release();
      /** Undo's plugin alone: the others hold this window. */
      if (written !== '' && field.value === written) field[KEPT] = { text: written, state: view.state.reconfigure({ plugins: undoing.proseMirror }), plugins, made };
      view.destroy();
    },
    format: (name, value) => {
      live.adopt();
      const done = run(name, value);
      if (done) view.focus();
      return done;
    },
    isOn: (name, value) => {
      for (let i = plugins.length - 1; i >= 0; i--) {
        const { active } = plugins[i];
        if (active !== undefined && Object.hasOwn(active, name)) return active[name](view.state, value);
      }
      return false;
    },
    has: (name) => commandOf(name) !== null,
    redraw: () => redraw(view),
    float: (toolbar) => floats.set(toolbar),
    selectionBox: () => {
      const { selection } = view.state;
      /** Text only: a block or a picture selected as a whole (the handle's press) is no place for Bold or a link. */
      if (!(selection instanceof TextSelection) || selection.empty || !view.hasFocus()) return null;
      const start = view.coordsAtPos(selection.from, 1);
      const end = view.coordsAtPos(selection.to, -1);
      const win = view.dom.ownerDocument.defaultView as Window;
      /**
       * On one line, between its two ends; across lines, over the text column (the editor's content box), as Medium's and Notion's toolbars
       * do: the two ends alone can be a few pixels at the far left, from the end of one line to the start of the next.
       */
      const across = end.top >= start.bottom;
      const column = across ? view.dom.getBoundingClientRect() : null;
      const style = across ? win.getComputedStyle(view.dom) : null;
      const box = {
        left: column === null ? Math.min(start.left, end.left) : column.left + parseFloat(style!.paddingLeft),
        right: column === null ? Math.max(start.right, end.right) : column.right - parseFloat(style!.paddingRight),
        top: Math.min(start.top, end.top),
        bottom: Math.max(start.bottom, end.bottom),
      };
      const shown = shownOf(scrollerOf(view.dom, win), win);
      return box.bottom > shown.top && box.top < shown.bottom ? box : null;
    },
  };
  return live;
};
