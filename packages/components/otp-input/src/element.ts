/**
 * **<vera-otp-input>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * **One native input, the author's**, never moved, cloned or split: autofill, paste, undo, the caret, reset, `required`
 * and screen readers are the platform's, and with no script it is a working field. The element writes a mark on it and
 * two private custom properties on the host, for the look (`otp-input/sheet.ts`); its value changes only where a paste
 * or a drop is cleaned, through the browser's own editing.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, borrow, type Borrowed, labelName, ownNodes } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { clean } from './otp-input/clean.js';
import { LENGTH, LIT, LOOK, SHEET, SHOWN, WORKS } from './otp-input/sheet.js';
import type { OtpCompleteDetail } from './types.js';

/** The tag and the element's declared options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-otp-input', ownsChildren: true } as const;

const MARK = 'data-vera-otp-input';
/** The types with both a caret to read and a `maxlength` that holds. */
const TYPED = /^(?:text|search|url|tel|password)$/;

/** Development: what the markup lacks. Each code is named literally at its call. */
const warn = (host: HTMLElement, entry: HTMLInputElement | null) => {
  const subject = `<${host.localName}>`;
  if (entry === null) {
    if (ownNodes<HTMLInputElement>(host, 'input').some((node) => node.type === 'number'))
      console.warn(diagnostic('otp-input', subject, 'otp-input-number', __DEV__ && PROSE['otp-input-number']()));
    else console.warn(diagnostic('otp-input', subject, 'otp-input-no-input', __DEV__ && PROSE['otp-input-no-input']()));
    return;
  }
  if (entry.maxLength <= 0) console.warn(diagnostic('otp-input', subject, 'otp-input-no-maxlength', __DEV__ && PROSE['otp-input-no-maxlength']()));
  if (!/\bone-time-code\b/i.test(entry.getAttribute('autocomplete') ?? ''))
    console.warn(diagnostic('otp-input', subject, 'otp-input-no-autocomplete', __DEV__ && PROSE['otp-input-no-autocomplete']()));
  if (labelName(entry) === '') console.warn(diagnostic('otp-input', subject, 'otp-input-unnamed', __DEV__ && PROSE['otp-input-unnamed']()));
};

/** The button Enter presses. */
const submitterOf = (form: HTMLFormElement): HTMLElement | undefined => [...(form.elements as HTMLCollectionOf<HTMLElement>)].find((node) => (node as HTMLButtonElement).type === 'submit');
/** The form is on its way, or Enter would not send it: it says it is busy, or that button is off or pending. */
const busy = (form: HTMLFormElement, button: HTMLElement | undefined): boolean =>
  form.getAttribute('aria-busy') === 'true' || (button !== undefined && (button.matches(':disabled') || button.getAttribute('aria-disabled') === 'true'));

const serve = (host: HTMLElement): (() => void) => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const root = host.getRootNode() as Document | ShadowRoot;
  const styled = host.hasAttribute('style');
  let entry: HTMLInputElement | null = null;
  /** The value before the edit under way, so an edit that completes the code is told from one that changes a full one. */
  let held = '';
  /** A whole code is being put over a full one: a new code, though the input was never shorter. */
  let replacing = false;
  let submitting = 0;
  let resetting = 0;
  /** The reset since a submit was put on its way: the last one, or the first that no listener canceled. */
  let undone: Event | undefined;

  const isFull = (value: string): boolean => entry !== null && entry.maxLength > 0 && value.length >= entry.maxLength;
  /** The root's, not the document's: in a shadow root the document's is the root's own host. */
  const focused = (): boolean => entry !== null && root.activeElement === entry;

  /** The `style` attribute as our last write left it: the observer passes over a change that is only that. */
  let ourStyle: string | null = null;
  /** Compared first: the observer below hears the host's own `style`, and a page that rewrites it gets ours back. */
  const place = (name: string, value: string) => {
    if (host.style.getPropertyValue(name) === value) return;
    host.style.setProperty(name, value);
    ourStyle = host.getAttribute('style');
  };
  /** Lights the box the caret is in: the last one when the code is full and the caret is after it. */
  const light = () => {
    const on = focused() && entry!.maxLength > 0;
    place(LIT, on ? String(Math.min(entry!.selectionStart ?? 0, entry!.maxLength - 1)) : '');
    const state = on ? 'lit' : '';
    if (host.getAttribute(`${MARK}-host`) !== state) host.setAttribute(`${MARK}-host`, state);
  };

  const submit = () => {
    const form = entry?.form;
    /** A reset since, that no listener canceled, took the code back: its own value may be a whole code too. */
    if (!form || undone?.defaultPrevented === false || !isFull(entry!.value) || !host.hasAttribute('autosubmit')) return;
    const button = submitterOf(form);
    if (!busy(form, button)) form.requestSubmit(button);
  };
  /**
   * Tells the page once the code is complete. `typed`: the edit was announced (`beforeinput`, a composition), so `held`
   * is what it changed. One that was not (a password manager's) may follow a value the page wrote unheard, so there
   * another full code counts as a new one.
   */
  const settle = (typed: boolean) => {
    const { value } = entry!;
    const known = isFull(held) && (typed || value === held) && !replacing;
    replacing = false;
    held = value;
    if (!isFull(value)) return win.clearTimeout(submitting);
    if (known) return;
    const detail: OtpCompleteDetail = { value };
    if (!host.dispatchEvent(new win.CustomEvent('otpcomplete', { detail, bubbles: true, cancelable: true })) || !host.hasAttribute('autosubmit')) return;
    /** A task later: the `input` event has not yet reached the form or a framework's root, which may keep the value. */
    win.clearTimeout(submitting);
    undone = undefined;
    submitting = win.setTimeout(submit, 0);
  };

  /**
   * Puts `text` in the selection's place through the browser's own editing, so undo brings back what was there and
   * `maxlength` cuts it. Only where that is refused is the value written, cut the same way, with the `input` event the
   * paste would have fired. The setter is the prototype's: React tracks a controlled value through an own-property one.
   */
  const insert = (text: string, inputType: string) => {
    /** A drop can land on an input that has no focus, and the command edits what has it. */
    if (!focused()) entry!.focus();
    if (focused() && typeof doc.execCommand === 'function' && doc.execCommand('insertText', false, text)) return;
    const { value, maxLength } = entry!;
    const from = entry!.selectionStart ?? value.length;
    const to = entry!.selectionEnd ?? value.length;
    const kept = maxLength < 0 ? text : text.slice(0, Math.max(0, maxLength - value.length + to - from));
    if (kept === '') return;
    Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value')!.set!.call(entry, value.slice(0, from) + kept + value.slice(to));
    entry!.setSelectionRange(from + kept.length, from + kept.length);
    entry!.dispatchEvent(new win.InputEvent('input', { bubbles: true, composed: true, inputType, data: kept }));
  };

  const ours = (event: Event): boolean => entry !== null && event.composedPath()[0] === entry;
  const onBeforeInput = (event: InputEvent) => {
    if (!ours(event) || event.isComposing) return;
    held = entry!.value;
    if (event.defaultPrevented || !event.cancelable || (event.inputType !== 'insertFromPaste' && event.inputType !== 'insertFromDrop')) return;
    const text = event.data ?? event.dataTransfer?.getData('text/plain') ?? '';
    const taken = clean(text, entry!.getAttribute('inputmode')?.toLowerCase() === 'numeric');
    /** A whole code pasted over a full one is the second try after a mistake: with the caret at the end the platform would drop it. */
    const again = isFull(held) && taken.length === entry!.maxLength;
    /** With nothing to take out the paste is the platform's. So is one with nothing left: the user sees what they pasted. */
    if ((taken === text && !again) || taken === '') return;
    event.preventDefault();
    if (again) {
      if (!focused()) entry!.focus();
      entry!.select();
      replacing = taken !== held;
    }
    insert(taken, event.inputType);
    replacing = false;
  };
  const onInput = (event: Event) => {
    if (!ours(event)) return;
    light();
    if (!(event as InputEvent).isComposing) settle(Boolean((event as InputEvent).inputType));
  };
  const onCompositionStart = (event: Event) => {
    if (ours(event)) held = entry!.value;
  };
  /** Chromium sends no `input` after it. */
  const onCompositionEnd = (event: Event) => {
    if (ours(event)) settle(true);
  };
  /**
   * A reset reaches the form before its values are back: read a task later. One the page cancels resets nothing, and may be canceled by a listener
   * behind this one, so a submit on its way asks when it goes.
   */
  const onReset = (event: Event) => {
    if (entry === null || event.target !== entry.form) return;
    if (!undone || undone.defaultPrevented) undone = event;
    win.clearTimeout(resetting);
    resetting = win.setTimeout(() => {
      held = entry?.value ?? '';
      light();
    }, 0);
  };

  /** The document's selectionchange only while focus is inside: a page of many would run them all at each one. */
  const onFocusIn = () => {
    doc.addEventListener('selectionchange', light);
    light();
  };
  const onFocusOut = () => {
    doc.removeEventListener('selectionchange', light);
    light();
  };

  /** The author's button that shows a masked code: looked for only under `masked`. The hiding itself is the sheet's. */
  let reveal: HTMLButtonElement | null = null;
  let marks: Borrowed | null = null;
  const onReveal = (event: Event) => {
    if (event.defaultPrevented) return;
    /** A button with no `type` would submit. */
    event.preventDefault();
    marks?.write(reveal!, 'aria-pressed', String(host.toggleAttribute(SHOWN)));
  };
  const serveReveal = (found: HTMLButtonElement | null) => {
    if (found === reveal) return;
    reveal?.removeEventListener('click', onReveal);
    marks?.giveBack();
    reveal = found;
    /** With nothing to hide it again, the code is hidden. */
    if (found === null) return host.removeAttribute(SHOWN);
    marks ??= /*@__NOINLINE__*/ borrow();
    marks.write(found, 'hidden', null);
    marks.write(found, 'aria-pressed', String(host.hasAttribute(SHOWN)));
    found.addEventListener('click', onReveal);
  };

  /** The input there is now: it can come after the host, and a framework can swap it. */
  const track = () => {
    const found = ownNodes<HTMLInputElement>(host, 'input').find((node) => TYPED.test(node.type)) ?? null;
    if (found !== entry) {
      win.clearTimeout(submitting);
      entry?.removeAttribute(MARK);
      entry = found;
      held = found?.value ?? '';
    }
    const boxed = entry !== null && entry.maxLength > 0;
    entry?.toggleAttribute(MARK, boxed);
    place(LENGTH, boxed ? String(entry!.maxLength) : '');
    serveReveal(host.hasAttribute('masked') ? (ownNodes<HTMLButtonElement>(host, 'button[data-vera-part="reveal"]')[0] ?? null) : null);
    /** Focus already inside, with no focusin to come: an autofocused input, or one a framework appends while focused. A repeat add is nothing. */
    if (focused()) doc.addEventListener('selectionchange', light);
    light();
  };

  track();
  const observer = new win.MutationObserver((records) => {
    /** Its own light moving is no change of the page's: the style stands as it was written. */
    if (records.every(({ target, attributeName }) => target === host && attributeName === 'style') && host.getAttribute('style') === ourStyle) return;
    track();
  });
  observer.observe(host, { childList: true, subtree: true, attributeFilter: ['masked', 'maxlength', 'style', 'type'] });
  let timer = 0;
  /** Development: a task later, so a framework that appends the input after the host, and a field's label, have run. */
  if (__DEV__) timer = win.setTimeout(() => warn(host, entry), 0);
  host.addEventListener('beforeinput', onBeforeInput);
  host.addEventListener('input', onInput);
  host.addEventListener('compositionstart', onCompositionStart);
  host.addEventListener('compositionend', onCompositionEnd);
  host.addEventListener('focusin', onFocusIn);
  host.addEventListener('focusout', onFocusOut);
  /** Every engine fires it at the document for a light input, heard while focus is inside; the host hears one that stays inside a shadow root. */
  host.addEventListener('selectionchange', light);
  root.addEventListener('reset', onReset);
  return () => {
    observer.disconnect();
    win.clearTimeout(submitting);
    win.clearTimeout(resetting);
    if (__DEV__) win.clearTimeout(timer);
    host.removeEventListener('beforeinput', onBeforeInput);
    host.removeEventListener('input', onInput);
    host.removeEventListener('compositionstart', onCompositionStart);
    host.removeEventListener('compositionend', onCompositionEnd);
    host.removeEventListener('focusin', onFocusIn);
    host.removeEventListener('focusout', onFocusOut);
    host.removeEventListener('selectionchange', light);
    doc.removeEventListener('selectionchange', light);
    root.removeEventListener('reset', onReset);
    entry?.removeAttribute(MARK);
    serveReveal(null);
    host.removeAttribute(`${MARK}-host`);
    place(LENGTH, '');
    place(LIT, '');
    if (!styled && host.getAttribute('style') === '') host.removeAttribute('style');
  };
};

/** The setup: no render (the children are the author's). One effect, before paint, adopts the look and serves the input. */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  effect(
    () => {
      adoptOwnSheet(host, SHEET, LOOK, WORKS);
      return serve(host);
    },
    { timing: 'layout' },
  );
  return undefined;
};
