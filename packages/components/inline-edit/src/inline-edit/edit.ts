/**
 * **One text field that saves itself**, the tag's or the page's own (`./plain`): when it saves, what Escape puts back, and a save that can wait for a server.
 */
import { announce } from '@verajs/hooks/announce';
import { borrow, composing, tellField, writeField } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import type { InlineEditSaveDetail } from '../types.js';

/** The page's own field. */
export type Field = HTMLInputElement | HTMLTextAreaElement;

/** The input types a value typed as text belongs to. A date, a checkbox or a select is "left" in another sense, and is not served. */
const TEXT = /^(?:text|search|url|tel|email|number)$/;
export const isField = (node: Element): node is Field => node.localName === 'textarea' || (node.localName === 'input' && TEXT.test((node as HTMLInputElement).type));

/** What ends a press on a button, heard on the document only while one is under way. */
const ENDS = ['pointerup', 'mouseup', 'pointercancel'] as const;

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

/** The events of the field that `on` takes. */
export const EDITS = ['focusin', 'input', 'keydown'] as const;
/** A field served as one that is edited in place. */
export type Edit = {
  on: (event: Event) => void;
  /** A press on the page's save or cancel button, or on what else belongs to the field, is down: focus leaving the field for it is not "leaving". */
  press: () => void;
  /** Focus left the field, or what is around it. */
  left: () => void;
  part: (name: string | null) => void;
  /** The field's value is the saved one, after a reset. */
  settle: () => void;
  unfail: () => void;
  stop: () => void;
};

/**
 * `host` has the states, sends the event and is what a save is said for: the tag, or the field itself. `option` reads an attribute of the page's by its name on the tag, and `within` says
 * whether the focus is still in what belongs to the field.
 */
export const editOf = (field: Field, host: HTMLElement, subject: string, option: (name: string) => string | null, within: () => boolean): Edit => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  /** The value Escape goes back to: read when focus arrives on an unedited field, and after each save. */
  let previous = field.value;
  let edited = false;
  let saving = false;
  let pressing = false;
  /** Ends the press a task after the pointer is up. */
  let ending = 0;

  const settle = (value: string): void => {
    previous = value;
    edited = false;
  };
  const dirty = (): boolean => edited && field.value !== previous;
  /** A save that failed is marked for the look until the next save or Escape: said once, seen for as long as it is so. */
  const unfail = (): void => host.removeAttribute('data-vera-failed');
  const restore = (): void => {
    if (dirty()) put(field, previous);
    edited = false;
    unfail();
  };
  const say = (name: string, words: string): void => announce(host, option(`${name}-label`) ?? words);

  const save = async (): Promise<void> => {
    if (saving || !dirty()) return;
    /** The platform's rules; its `invalid` is how the author's own error, or `<vera-field>`'s, shows. */
    if (!field.checkValidity()) return;
    const { value } = field;
    const waits: Promise<unknown>[] = [];
    let open = true;
    const detail: InlineEditSaveDetail = {
      value,
      previous,
      waitUntil: (saved) => {
        if (open) waits.push(saved);
        else if (__DEV__) console.warn(diagnostic('inline-edit', subject, 'inline-edit-late-wait', __DEV__ && PROSE['inline-edit-late-wait']()));
      },
    };
    const go = host.dispatchEvent(new win.CustomEvent<InlineEditSaveDetail>('inlineeditsave', { detail, bubbles: true, cancelable: true }));
    open = false;
    if (!go) return;
    unfail();
    if (waits.length === 0) {
      settle(value);
      say('saved', 'Saved');
      return;
    }
    saving = true;
    const busy = borrow();
    busy.write(field, 'readonly', '');
    busy.write(field, 'aria-busy', 'true');
    host.setAttribute('data-vera-saving', '');
    say('saving', 'Saving');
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
      say('failed', 'Not saved');
    } else {
      settle(value);
      say('saved', 'Saved');
    }
  };

  const leave = (): void => {
    if (option('save-on-blur') !== 'false') void save();
  };
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || composing(event)) return;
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
   * The document is heard only from a press on what belongs to the field to that press's end: a table of 500 editable cells would
   * otherwise keep 1,500 listeners, and every pointer up on the page would run them all.
   */
  const hear = (on: boolean): void => {
    pressing = on;
    for (const type of ENDS) {
      if (on) doc.addEventListener(type, onPointerEnd);
      else doc.removeEventListener(type, onPointerEnd);
    }
  };
  /** The press is over. One released elsewhere pressed nothing, so if focus has gone the field was left. */
  const onPointerEnd = (): void => {
    win.clearTimeout(ending);
    ending = win.setTimeout(() => {
      hear(false);
      if (!within()) leave();
    }, 0);
  };

  return {
    on: (event) => {
      if (event.type === 'keydown') onKeyDown(event as KeyboardEvent);
      else if (event.type === 'input') edited = true;
      else if (!edited) previous = field.value;
    },
    press: () => {
      win.clearTimeout(ending);
      if (!pressing) hear(true);
    },
    left: () => {
      if (!pressing) leave();
    },
    part: (name) => {
      if (name === 'save') void save();
      else if (name === 'cancel') restore();
    },
    settle: () => settle(field.value),
    unfail,
    stop: () => {
      win.clearTimeout(ending);
      hear(false);
      unfail();
    },
  };
};
