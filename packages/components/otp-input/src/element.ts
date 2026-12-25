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
import { adoptOwnSheet, borrow, type Borrowed, ownNodes, plainStart } from '@verajs/components-utils';
import { diagnostic, warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { lacks, warnLacks } from './otp-input/checks.js';
import { codeOf, EDITS, isFocused, litAt, TYPED } from './otp-input/code.js';
import { LENGTH, LIT, SHOWN } from './otp-input/mark.js';
import { RULES, SHEET } from './otp-input/sheet.js';
import type { Code } from './types.js';

/** The tag and the element's declared options, handed to core's `define` by `register.ts`. Every attribute is read at use. */
export const options = { tag: 'vera-otp-input', ownsChildren: true } as const;

const MARK = 'data-vera-otp-input';
/** Development: what the markup lacks. Each code is named literally at its call. */
const warn = (host: HTMLElement, entry: HTMLInputElement | null) => {
  const subject = `<${host.localName}>`;
  if (entry === null) {
    if (ownNodes<HTMLInputElement>(host, 'input').some((node) => node.type === 'number'))
      console.warn(diagnostic('otp-input', subject, 'otp-input-number', __DEV__ && PROSE['otp-input-number']()));
    else console.warn(diagnostic('otp-input', subject, 'otp-input-no-input', __DEV__ && PROSE['otp-input-no-input']()));
    return;
  }
  warnLacks(subject, lacks(entry));
  warnOnce('otp-input', subject, 'otp-input-tag-goes', __DEV__ && PROSE['otp-input-tag-goes'](plainStart(host, entry, MARK, [['masked', 'data-vera-masked'], ['autosubmit', 'data-vera-autosubmit']])));
};

const serve = (host: HTMLElement): (() => void) => {
  const doc = host.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const root = host.getRootNode();
  const styled = host.hasAttribute('style');
  let entry: HTMLInputElement | null = null;
  let code: Code | undefined;

  /** The `style` attribute as our last write left it: the observer passes over a change that is only that. */
  let ourStyle: string | null = null;
  /** Compared first: the observer below hears the host's own `style`, and a page that rewrites it gets ours back. */
  const place = (name: string, value: string) => {
    if (host.style.getPropertyValue(name) === value) return;
    host.style.setProperty(name, value);
    ourStyle = host.getAttribute('style');
  };
  const light = () => {
    const at = entry === null ? '' : litAt(entry);
    place(LIT, at);
    const state = at === '' ? '' : 'lit';
    if (host.getAttribute(`${MARK}-host`) !== state) host.setAttribute(`${MARK}-host`, state);
  };
  const autosubmits = () => host.hasAttribute('autosubmit');
  const onEdit = (event: Event) => {
    if (entry !== null && event.composedPath()[0] === entry) code!.on(event);
  };
  const onReset = (event: Event) => {
    if (entry !== null && event.target === entry.form) code!.on(event);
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
      code?.stop();
      entry?.removeAttribute(MARK);
      entry = found;
      code = found === null ? undefined : /*@__NOINLINE__*/ codeOf(found, host, autosubmits, light);
    }
    const boxed = entry !== null && entry.maxLength > 0;
    entry?.toggleAttribute(MARK, boxed);
    place(LENGTH, boxed ? String(entry!.maxLength) : '');
    serveReveal(host.hasAttribute('masked') ? (ownNodes<HTMLButtonElement>(host, 'button[data-vera-part="reveal"]')[0] ?? null) : null);
    /** Focus already inside, with no focusin to come: an autofocused input, or one a framework appends while focused. A repeat add is nothing. */
    if (entry !== null && isFocused(entry)) doc.addEventListener('selectionchange', light);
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
  for (const type of EDITS) host.addEventListener(type, onEdit);
  host.addEventListener('focusin', onFocusIn);
  host.addEventListener('focusout', onFocusOut);
  /** Every engine fires it at the document for a light input, heard while focus is inside; the host hears one that stays inside a shadow root. */
  host.addEventListener('selectionchange', light);
  root.addEventListener('reset', onReset);
  return () => {
    observer.disconnect();
    code?.stop();
    if (__DEV__) win.clearTimeout(timer);
    for (const type of EDITS) host.removeEventListener(type, onEdit);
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
      adoptOwnSheet(host, SHEET, RULES);
      return serve(host);
    },
    { timing: 'layout' },
  );
  return undefined;
};
