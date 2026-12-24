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
import { announce } from '@verajs/hooks/announce';
import { adoptOwnSheet, borrow, composing, labelName, onReset, tellField, writeField } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { RULES, SHEET } from './inline-edit/sheet.js';

/** The tag, handed to core's `define` by `register.ts`. No declared attribute: each is read when it is used. */
export const options = {
  tag: 'vera-inline-edit',
  /** Nothing is rendered: the field, its label and the buttons are the author's, so light slots never park them. */
  ownsChildren: true,
} as const;

type Field = HTMLInputElement | HTMLTextAreaElement;

/** `inlineeditsave`'s detail. `waitUntil` counts only while the event is being dispatched, as a service worker's does. */
export type InlineEditSaveDetail = { value: string; previous: string; waitUntil: (saved: Promise<unknown>) => void };

/** What ends a press on our buttons, heard on the document only while one is under way. */
const ENDS = ['pointerup', 'mouseup', 'pointercancel'] as const;
/** The input types a value typed as text belongs to. A date, a checkbox or a select is "left" in another sense, and is not served. */
const TEXT = /^(?:text|search|url|tel|email|number)$/;
const isField = (node: Element): node is Field => node.localName === 'textarea' || (node.localName === 'input' && TEXT.test((node as HTMLInputElement).type));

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

/**
 * Puts `value` in through the browser's own editing, so undo still works and a framework hears an `input` it trusts; the
 * setter is for an engine that refuses, or where `maxlength` cut the text.
 */
const put = (field: Field, value: string): void => {
  const doc = field.ownerDocument;
  if (doc.activeElement === field || (field.getRootNode() as Document | ShadowRoot).activeElement === field) {
    field.select();
    if (value === '') doc.execCommand?.('delete');
    else doc.execCommand?.('insertText', false, value);
  }
  if (field.value === value) return;
  writeField(field, value);
  tellField(field, 'input');
};

/** Development: what the markup lacks. Each code is named literally at its call. */
const warn = (host: Element, field: Field | null): void => {
  const subject = `<${host.localName}>`;
  if (field === null) console.warn(diagnostic('inline-edit', subject, 'inline-edit-no-field', __DEV__ && PROSE['inline-edit-no-field']()));
  else if (labelName(field) === '') console.warn(diagnostic('inline-edit', subject, 'inline-edit-no-name', __DEV__ && PROSE['inline-edit-no-name']()));
  for (const button of host.querySelectorAll<HTMLButtonElement>('button[data-vera-part="save"],button[data-vera-part="cancel"]')) {
    if (button.type !== 'submit' || button.form === null) continue;
    console.warn(diagnostic('inline-edit', subject, 'inline-edit-submits', __DEV__ && PROSE['inline-edit-submits']()));
    break;
  }
};

const editing = (host: HTMLElement): (() => void) | undefined => {
  const win = host.ownerDocument.defaultView;
  if (win === null) return undefined;
  let field: Field | null = null;
  /** The value Escape goes back to: read when focus arrives on an unedited field, and after each save. */
  let previous = '';
  let edited = false;
  let saving = false;
  /** A press is down on the author's save or cancel button: focus leaving the field for it is not "leaving". */
  let pressing = false;
  /** Ends the press a task after the pointer is up. */
  let ending = 0;

  const settle = (value: string): void => {
    previous = value;
    edited = false;
  };
  const dirty = (): boolean => field !== null && edited && field.value !== previous;
  /** A save that failed is marked for the look until the next save or Escape: said once, seen for as long as it is so. */
  const unfail = (): void => host.removeAttribute('data-vera-failed');
  const restore = (): void => {
    if (field !== null && dirty()) put(field, previous);
    edited = false;
    unfail();
  };
  const label = (name: string, words: string): string => host.getAttribute(name) ?? words;

  const save = async (): Promise<void> => {
    const target = field;
    if (target === null || saving || !dirty()) return;
    /** The platform's rules; its `invalid` is how the author's own error, or `<vera-field>`'s, shows. */
    if (!target.checkValidity()) return;
    const value = target.value;
    const waits: Promise<unknown>[] = [];
    let open = true;
    const detail: InlineEditSaveDetail = {
      value,
      previous,
      waitUntil: (saved) => {
        if (open) waits.push(saved);
        else if (__DEV__) console.warn(diagnostic('inline-edit', `<${host.localName}>`, 'inline-edit-late-wait', __DEV__ && PROSE['inline-edit-late-wait']()));
      },
    };
    const go = host.dispatchEvent(new win.CustomEvent<InlineEditSaveDetail>('inlineeditsave', { detail, bubbles: true, cancelable: true }));
    open = false;
    if (!go) return;
    unfail();
    if (waits.length === 0) {
      settle(value);
      announce(host, label('saved-label', 'Saved'));
      return;
    }
    saving = true;
    const busy = borrow();
    busy.write(target, 'readonly', '');
    busy.write(target, 'aria-busy', 'true');
    host.setAttribute('data-vera-saving', '');
    announce(host, label('saving-label', 'Saving'));
    let failed = false;
    try {
      await Promise.all(waits);
    } catch {
      failed = true;
    }
    saving = false;
    busy.giveBack();
    host.removeAttribute('data-vera-saving');
    if (failed) {
      host.setAttribute('data-vera-failed', '');
      announce(host, label('failed-label', 'Not saved'));
    }
    else {
      if (field === target) settle(value);
      announce(host, label('saved-label', 'Saved'));
    }
  };

  const onFocusIn = (event: FocusEvent): void => {
    if (event.target === field && field !== null && !edited) previous = field.value;
  };
  const onInput = (event: Event): void => {
    if (event.target === field) edited = true;
  };
  const leave = (): void => {
    if (host.getAttribute('save-on-blur') !== 'false') void save();
  };
  const onFocusOut = (event: FocusEvent): void => {
    if (pressing || (event.relatedTarget !== null && host.contains(event.relatedTarget as Node))) return;
    leave();
  };
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.target !== field || field === null || event.defaultPrevented || composing(event)) return;
    if (event.key === 'Escape') {
      /** Only with something to put back: otherwise it is the dialog's or the popover's key. */
      if (saving || !dirty()) return;
      event.preventDefault();
      restore();
    } else if (event.key === 'Enter' && (field.localName === 'input' || event.ctrlKey || event.metaKey)) {
      /** In an input it would submit the form around it. */
      event.preventDefault();
      void save();
    }
  };
  /**
   * The document is heard only from a press on our save or cancel button to that press's end: a table of 500 editable cells would
   * otherwise keep 1,500 listeners, and every pointer up on the page would run them all.
   */
  let hearing = false;
  const hear = (on: boolean): void => {
    if (on === hearing) return;
    hearing = on;
    const doc = host.ownerDocument;
    for (const type of ENDS) {
      if (on) doc.addEventListener(type, onPointerEnd);
      else doc.removeEventListener(type, onPointerEnd);
    }
  };
  /** Heard as `mousedown` too: after a tap the pointer is up before the mouse events that move focus. */
  const onPointerDown = (event: Event): void => {
    if (partOf(host, event) === null) return;
    pressing = true;
    win.clearTimeout(ending);
    hear(true);
  };
  /** The press is over. One released elsewhere pressed nothing, so if focus has gone the field was left. */
  const onPointerEnd = (): void => {
    if (!pressing) return;
    win.clearTimeout(ending);
    ending = win.setTimeout(() => {
      pressing = false;
      hear(false);
      if (!host.matches(':focus-within')) leave();
    }, 0);
  };
  const onClick = (event: Event): void => {
    const part = event.defaultPrevented ? null : partOf(host, event);
    if (part === 'save') void save();
    else if (part === 'cancel') restore();
  };

  let timer = 0;
  /** The field's mark, lent: one the author wrote is theirs when the element lets go. */
  const marked = borrow();
  const serve = (): void => {
    const now = fieldOf(host);
    if (now === field) return;
    marked.giveBack();
    field = now;
    if (field !== null) marked.write(field, 'data-vera-inline-edit', '');
    settle(field?.value ?? '');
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
    () => settle(field?.value ?? ''),
  );
  host.addEventListener('focusin', onFocusIn);
  host.addEventListener('focusout', onFocusOut);
  host.addEventListener('input', onInput);
  host.addEventListener('keydown', onKeyDown);
  host.addEventListener('pointerdown', onPointerDown);
  host.addEventListener('mousedown', onPointerDown);
  host.addEventListener('click', onClick);
  return () => {
    unfail();
    observer.disconnect();
    win.clearTimeout(ending);
    if (__DEV__) win.clearTimeout(timer);
    host.removeEventListener('focusin', onFocusIn);
    host.removeEventListener('focusout', onFocusOut);
    host.removeEventListener('input', onInput);
    host.removeEventListener('keydown', onKeyDown);
    host.removeEventListener('pointerdown', onPointerDown);
    host.removeEventListener('mousedown', onPointerDown);
    host.removeEventListener('click', onClick);
    dropReset();
    hear(false);
    marked.giveBack();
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
