/**
 * **What is done to one code input**, the tag's or the page's own (`./plain`): a paste is cleaned before `maxlength` cuts it, a code is told once it is complete, and the form is sent then
 * where that is asked for. Its value changes only where a paste or a drop is cleaned, through the browser's own editing.
 */
import type { OtpCompleteDetail } from '../types.js';
import { clean } from './clean.js';

/** The types with both a caret to read and a `maxlength` that holds. */
export const TYPED = /^(?:text|search|url|tel|password)$/;
/** The root's, not the document's: in a shadow root the document's is the root's own host. */
export const isFocused = (input: HTMLInputElement): boolean => (input.getRootNode() as Document | ShadowRoot).activeElement === input;
/** The box the caret is in: the last one when the code is full and the caret is after it. '' without the focus. */
export const litAt = (input: HTMLInputElement): string => (isFocused(input) && input.maxLength > 0 ? String(Math.min(input.selectionStart ?? 0, input.maxLength - 1)) : '');

/** The button Enter presses. */
const submitterOf = (form: HTMLFormElement): HTMLElement | undefined => [...(form.elements as HTMLCollectionOf<HTMLElement>)].find((node) => (node as HTMLButtonElement).type === 'submit');
/** The form is on its way, or Enter would not send it: it says it is busy, or that button is off or pending. */
const busy = (form: HTMLFormElement, button: HTMLElement | undefined): boolean =>
  form.getAttribute('aria-busy') === 'true' || (button !== undefined && (button.matches(':disabled') || button.getAttribute('aria-disabled') === 'true'));

/** The events of the input that `on` takes. A `reset` of its form is the fifth. */
export const EDITS = ['beforeinput', 'input', 'compositionstart', 'compositionend'] as const;
/** A code's field, served. */
export type Code = { on: (event: Event) => void; stop: () => void };

/**
 * `told` is where `otpcomplete` is sent, and `light` is called where the caret may have moved with no `selectionchange` yet. `held` is the value before the edit under way, so an edit that
 * completes the code is told from one that changes a full one.
 */
export const codeOf = (input: HTMLInputElement, told: EventTarget, autosubmits: () => boolean, light: () => void, held = input.value): Code => {
  const doc = input.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  /** A whole code is being put over a full one: a new code, though the input was never shorter. */
  let replacing = false;
  let submitting = 0;
  let resetting = 0;
  /** The reset since a submit was put on its way: the last one, or the first that no listener canceled. */
  let undone: Event | undefined;

  const isFull = (value: string): boolean => input.maxLength > 0 && value.length >= input.maxLength;

  const submit = () => {
    const { form } = input;
    /** A reset since, that no listener canceled, took the code back: its own value may be a whole code too. */
    if (!form || undone?.defaultPrevented === false || !isFull(input.value) || !autosubmits()) return;
    const button = submitterOf(form);
    if (!busy(form, button)) form.requestSubmit(button);
  };
  /**
   * Tells the page once the code is complete. `typed`: the edit was announced (`beforeinput`, a composition), so `held`
   * is what it changed. One that was not (a password manager's) may follow a value the page wrote unheard, so there
   * another full code counts as a new one.
   */
  const settle = (typed: boolean) => {
    const { value } = input;
    const known = isFull(held) && (typed || value === held) && !replacing;
    replacing = false;
    held = value;
    if (!isFull(value)) return win.clearTimeout(submitting);
    if (known) return;
    const detail: OtpCompleteDetail = { value };
    if (!told.dispatchEvent(new win.CustomEvent('otpcomplete', { detail, bubbles: true, cancelable: true })) || !autosubmits()) return;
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
    if (!isFocused(input)) input.focus();
    if (isFocused(input) && typeof doc.execCommand === 'function' && doc.execCommand('insertText', false, text)) return;
    const { value, maxLength } = input;
    const from = input.selectionStart ?? value.length;
    const to = input.selectionEnd ?? value.length;
    const kept = maxLength < 0 ? text : text.slice(0, Math.max(0, maxLength - value.length + to - from));
    if (kept === '') return;
    Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value')!.set!.call(input, value.slice(0, from) + kept + value.slice(to));
    input.setSelectionRange(from + kept.length, from + kept.length);
    input.dispatchEvent(new win.InputEvent('input', { bubbles: true, composed: true, inputType, data: kept }));
  };

  const beforeInput = (event: InputEvent) => {
    if (event.isComposing) return;
    held = input.value;
    if (event.defaultPrevented || !event.cancelable || (event.inputType !== 'insertFromPaste' && event.inputType !== 'insertFromDrop')) return;
    const text = event.data ?? event.dataTransfer?.getData('text/plain') ?? '';
    const taken = clean(text, input.getAttribute('inputmode')?.toLowerCase() === 'numeric');
    /** A whole code pasted over a full one is the second try after a mistake: with the caret at the end the platform would drop it. */
    const again = isFull(held) && taken.length === input.maxLength;
    /** With nothing to take out the paste is the platform's. So is one with nothing left: the user sees what they pasted. */
    if ((taken === text && !again) || taken === '') return;
    event.preventDefault();
    if (again) {
      if (!isFocused(input)) input.focus();
      input.select();
      replacing = taken !== held;
    }
    insert(taken, event.inputType);
    replacing = false;
  };
  /**
   * A reset reaches the form before its values are back: read a task later. One the page cancels resets nothing, and may be canceled by a listener
   * behind this one, so a submit on its way asks when it goes.
   */
  const reset = (event: Event) => {
    if (!undone || undone.defaultPrevented) undone = event;
    win.clearTimeout(resetting);
    resetting = win.setTimeout(() => {
      held = input.value;
      light();
    }, 0);
  };

  return {
    on: (event) => {
      if (event.type === 'beforeinput') beforeInput(event as InputEvent);
      else if (event.type === 'compositionstart') held = input.value;
      else if (event.type === 'reset') reset(event);
      /** Chromium sends no `input` after it. */
      else if (event.type === 'compositionend') settle(true);
      else {
        light();
        if (!(event as InputEvent).isComposing) settle(Boolean((event as InputEvent).inputType));
      }
    },
    stop: () => {
      win.clearTimeout(submitting);
      win.clearTimeout(resetting);
    },
  };
};
