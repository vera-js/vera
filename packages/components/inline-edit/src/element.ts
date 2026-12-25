/**
 * **<vera-inline-edit>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * There is no read view to swap for a field. The author's own `<input>` or `<textarea>` is always the field, drawn as text
 * until it is hovered, focused or changed: focus is never lost, the caret lands where it was pressed, nothing on the page
 * moves, and with no script it is a field in a form. The element adds when it saves, what Escape puts back, and a save
 * that can wait for a server.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, borrow, onReset, plainStart } from '@verajs/components-utils';
import { diagnostic, warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { warnName, warnSubmits } from './inline-edit/checks.js';
import { EDITS, editOf, isField } from './inline-edit/edit.js';
import { KEY, MARK } from './inline-edit/mark.js';
import { RULES, SHEET } from './inline-edit/sheet.js';
import type { Edit, Field } from './types.js';

/** The tag, handed to core's `define` by `register.ts`. No declared attribute: each is read when it is used. */
export const options = {
  tag: 'vera-inline-edit',
  /** Nothing is rendered: the field, its label and the buttons are the author's, so light slots never park them. */
  ownsChildren: true,
} as const;

export type { InlineEditSaveDetail } from './types.js';
type Served = Field & { [KEY]?: Edit };

/** The field served: the first in the host, in tree order, not inside another custom element (that one's is its own). */
const fieldOf = (host: Element): Field | null => {
  for (const found of host.querySelectorAll('input,textarea')) {
    let at = found.parentElement;
    while (at !== null && at !== host && !at.localName.includes('-')) at = at.parentElement;
    if (at === host && isField(found)) return found;
  }
  return null;
};

/** The author's button of `part` that a press landed in, along its path: it may begin in an icon's shadow root. */
const partOf = (host: Element, event: Event): string | null => {
  for (const node of event.composedPath()) {
    if (node === host) return null;
    const part = (node as Element).getAttribute?.('data-vera-part');
    if (part === 'save' || part === 'cancel') return part;
  }
  return null;
};

/** Development: what the markup lacks. Each code is named literally at its call. */
const warn = (host: Element, field: Field | null): void => {
  const subject = `<${host.localName}>`;
  if (field === null) console.warn(diagnostic('inline-edit', subject, 'inline-edit-no-field', __DEV__ && PROSE['inline-edit-no-field']()));
  else {
    warnName(subject, field);
    warnOnce('inline-edit', subject, 'inline-edit-tag-goes', __DEV__ && PROSE['inline-edit-tag-goes'](plainStart(host, field, MARK, ['save-on-blur', 'saving-label', 'saved-label', 'failed-label'].map((name) => [name, `data-vera-${name}`]))));
  }
  warnSubmits(subject, host.querySelectorAll('button[data-vera-part="save"],button[data-vera-part="cancel"]'));
};

const editing = (host: HTMLElement): (() => void) | undefined => {
  const win = host.ownerDocument.defaultView;
  if (win === null) return undefined;
  let field: Field | null = null;
  let edit: Edit | undefined;

  const option = (name: string): string | null => host.getAttribute(name);
  const within = (): boolean => host.matches(':focus-within');
  const onEdit = (event: Event): void => {
    if (event.target === field) edit?.on(event);
  };
  const onFocusOut = (event: FocusEvent): void => {
    if (event.relatedTarget === null || !host.contains(event.relatedTarget as Node)) edit?.left();
  };
  /** Heard as `mousedown` too: after a tap the pointer is up before the mouse events that move focus. */
  const onPointerDown = (event: Event): void => {
    if (partOf(host, event) !== null) edit?.press();
  };
  const onClick = (event: Event): void => {
    if (!event.defaultPrevented) edit?.part(partOf(host, event));
  };

  let timer = 0;
  /** The field's mark, lent: one the author wrote is theirs when the element lets go. */
  const marked = borrow();
  const letGo = (): void => {
    edit?.stop();
    marked.giveBack();
    if (field !== null) delete (field as Served)[KEY];
  };
  const serve = (): void => {
    const now = fieldOf(host);
    if (now === field) return;
    letGo();
    field = now;
    edit = undefined;
    if (field !== null) {
      marked.write(field, MARK, '');
      (field as Served)[KEY] = edit = /*@__NOINLINE__*/ editOf(field, host, `<${host.localName}>`, option, within);
    }
    if (__DEV__) {
      win.clearTimeout(timer);
      /** A task later, so a `<vera-field>` around it, which labels the field in its own effect, has run. */
      timer = win.setTimeout(() => warn(host, field), 0);
    }
  };

  serve();
  if (__DEV__ && field === null) timer = win.setTimeout(() => warn(host, field), 0);
  const observer = new win.MutationObserver(serve);
  observer.observe(host, { childList: true, subtree: true });
  const dropReset = onReset(
    host,
    () => field?.form,
    () => edit?.settle(),
  );
  for (const type of EDITS) host.addEventListener(type, onEdit);
  host.addEventListener('focusout', onFocusOut);
  host.addEventListener('pointerdown', onPointerDown);
  host.addEventListener('mousedown', onPointerDown);
  host.addEventListener('click', onClick);
  return () => {
    observer.disconnect();
    if (__DEV__) win.clearTimeout(timer);
    for (const type of EDITS) host.removeEventListener(type, onEdit);
    host.removeEventListener('focusout', onFocusOut);
    host.removeEventListener('pointerdown', onPointerDown);
    host.removeEventListener('mousedown', onPointerDown);
    host.removeEventListener('click', onClick);
    dropReset();
    letGo();
  };
};

/** The setup: no render (the children are the author's). One effect, before paint, adopts the look into the host's root. */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  effect(
    () => {
      adoptOwnSheet(host, SHEET, RULES);
      return editing(host);
    },
    { timing: 'layout' },
  );
  return undefined;
};
