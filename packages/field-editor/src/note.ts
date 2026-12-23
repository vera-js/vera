/**
 * **The note on words of a text, with its buttons**: under the pointer, at a press and by key. What `marks` and `suggestions` share. Each makes its own, as
 * both can be in one editor.
 */
import { StateEffect, StateField } from '@codemirror/state';
import type { EditorState, Extension, StateEffectType } from '@codemirror/state';
import { EditorView, hoverTooltip, keymap, showTooltip } from '@codemirror/view';
import type { Tooltip } from '@codemirror/view';
import { BORDER, BORDER_CONTROL, FG, FOCUS, HOVER, RADIUS, SHADOW, SURFACE } from '@verajs/components-utils';
import type { TextRange } from './merge.js';

export type NoteButton = { label: string; press: (view: EditorView) => void };
/** What is said of one thing at a place. Text, never markup. */
export type NoteRow = { kind?: string; lines: readonly string[]; buttons: readonly NoteButton[] };
/** The note of a place, and where it is drawn. */
export type NoteContent = { from: number; rows: readonly NoteRow[] };
export type Note = {
  /** Opens it at a place, or closes it. A change of the text or the selection closes it too. */
  show: StateEffectType<number | null>;
  /** The next range after the selection, or the one before it, and around the end. None only where there are none. */
  next: <Range extends TextRange>(state: EditorState, all: readonly Range[], back: boolean) => Range | undefined;
  /** Selects a range, opens its note and says `said`. */
  goTo: (view: EditorView, range: TextRange, said: string) => void;
  extension: Extension;
};

/** An event of the editor's, bubbling. False where the page canceled it. */
export const tell = (view: EditorView, name: string, detail: object, cancelable = false): boolean => {
  const win = view.dom.ownerDocument.defaultView;
  return win === null || view.dom.dispatchEvent(new win.CustomEvent(name, { detail, bubbles: true, cancelable }));
};

export const createNote = (part: string, contentAt: (state: EditorState, at: number) => NoteContent | null): Note => {
  const show = StateEffect.define<number | null>();
  const close = (view: EditorView): void => view.dispatch({ effects: show.of(null) });
  const selector = `[data-vera-part=${part}]`;

  const drawn = (view: EditorView, rows: readonly NoteRow[]): HTMLElement => {
    const doc = view.dom.ownerDocument;
    const box = doc.createElement('div');
    box.setAttribute('data-vera-part', part);
    for (const { kind, lines, buttons } of rows) {
      const row = box.appendChild(doc.createElement('div'));
      if (kind !== undefined) row.setAttribute('data-kind', kind);
      for (const line of lines) row.appendChild(doc.createElement('p')).textContent = line;
      for (const { label, press } of buttons) {
        const button = row.appendChild(doc.createElement('button'));
        button.type = 'button';
        button.textContent = label;
        button.addEventListener('click', () => {
          view.focus();
          close(view);
          press(view);
        });
      }
    }
    box.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      /** Spent: a dialog around the editor stays. */
      event.preventDefault();
      event.stopPropagation();
      view.focus();
      close(view);
    });
    return box;
  };
  const noteAt = (state: EditorState, at: number | null): Tooltip | null => {
    const content = at === null ? null : contentAt(state, at);
    return content && { pos: content.from, above: false, create: (view) => ({ dom: drawn(view, content.rows) }) };
  };
  /** Where the note is open. */
  const OPEN = StateField.define<number | null>({
    create: () => null,
    update(value, transaction) {
      let open = transaction.docChanged || transaction.selection ? null : value;
      for (const effect of transaction.effects) if (effect.is(show)) open = effect.value;
      return open;
    },
    provide: (field) => showTooltip.compute([field], (state) => noteAt(state, state.field(field))),
  });

  /** Into the open note's first button, or opens the note at the caret. */
  const intoNote = (view: EditorView): boolean => {
    if (view.state.field(OPEN) === null) {
      const at = view.state.selection.main.head;
      if (contentAt(view.state, at) === null) return false;
      view.dispatch({ effects: show.of(at) });
    }
    view.dom.querySelector<HTMLElement>(`${selector} button`)?.focus();
    return true;
  };
  const closeNote = (view: EditorView): boolean => {
    if (view.state.field(OPEN) === null) return false;
    close(view);
    return true;
  };

  return {
    show,
    next(state, all, back) {
      const { from, to, empty } = state.selection.main;
      const order = (each: TextRange): number => each.from - from || each.to - to;
      if (back) {
        const before = all.filter((each) => order(each) < 0);
        return (before.length > 0 ? before : all).at(-1);
      }
      /** One that starts at the caret is the next, but not once its note is open: a place with no words would be so again and again. */
      const here = empty && state.field(OPEN) === null;
      return all.find((each) => (here ? each.from >= from : order(each) > 0)) ?? all[0];
    },
    goTo: (view, { from, to }, said) =>
      view.dispatch({ selection: { anchor: from, head: to }, effects: [show.of(from), EditorView.announce.of(said)], scrollIntoView: true }),
    extension: [
      OPEN,
      keymap.of([
        { key: 'Mod-.', run: intoNote },
        { key: 'Escape', run: closeNote },
      ]),
      /** A press opens a note as a pointer over it does: a finger has no hover. */
      EditorView.domEventHandlers({
        click: (event, view) => {
          const at = view.posAtCoords({ x: event.clientX, y: event.clientY });
          if (at !== null && view.state.selection.main.empty && contentAt(view.state, at) !== null) view.dispatch({ effects: show.of(at) });
          return false;
        },
      }),
      hoverTooltip((view, at) => (view.state.field(OPEN) === null ? noteAt(view.state, at) : null), {
        /** Else one under the pointer stays with the buttons of what is gone. */
        hideOn: (transaction) => transaction.docChanged || transaction.effects.some((effect) => effect.is(show)),
      }),
      EditorView.theme({
        [`.cm-tooltip:has(${selector})`]: { color: FG, backgroundColor: SURFACE, border: `1px solid ${BORDER}`, borderRadius: RADIUS, boxShadow: SHADOW },
        [selector]: { maxInlineSize: '40ch', padding: '4px 8px', whiteSpace: 'normal' },
        [`${selector} p`]: { margin: '4px 0' },
        [`${selector} button`]: {
          font: 'inherit',
          minHeight: '24px',
          marginInlineEnd: '4px',
          color: FG,
          background: HOVER,
          border: `1px solid ${BORDER_CONTROL}`,
          borderRadius: RADIUS,
        },
        [`${selector} button:focus-visible`]: { outline: `2px solid ${FOCUS}`, outlineOffset: '1px' },
      }),
    ],
  };
};
