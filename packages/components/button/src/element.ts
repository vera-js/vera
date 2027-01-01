/**
 * **<vera-button>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The control is the author's own `<button>` or `<a>`, read where it is and never moved, and REQUIRED: there is no
 * default render, because `<vera-button>Save</vera-button>` is no button before its script runs (unfocusable, deaf to
 * Enter, absent from the accessibility tree), and an upgrade that moved the text into a created button would lose
 * selection and focus. So a native submitter stays one (implicit submission, `form=`, `formaction`, `submitter`), and a
 * link stays a link. The element writes only marks onto the control and, while pending, one aria-hidden mark inside it, and
 * listens above it: the host's capture phase runs before any listener the author put on the control.
 */
import { effect, isServer, signal, untrack } from '@verajs/core';
import { want } from '@verajs/hooks/announce';
import type { Wanted } from '@verajs/hooks/announce';
import { adoptOwnSheet } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { warnName } from './button/checks.js';
import { APPEARANCES, pick, SCALES, SHAPES, VARIANTS } from './button/decide.js';
import { RULES, SHEET } from './button/sheet.js';

/** The tag and the element's declared attributes, handed to core's `define` by `register.ts`. */
export const options = {
  tag: 'vera-button',
  attributes: ['variant', 'appearance', 'scale', 'shape', 'pending', 'pending-label', 'pending-mark', 'done-label', 'data-vera-look'],
  /** Nothing is rendered: the control and everything in it are the author's, and the pending mark is written by hand. */
  foreignNodes: 'preserve',
  /**
   * The children are the control itself, never slot content: without this, a page that wires light-DOM slots parks
   * the author's `<button>` out of sight (`tests/component-demos.test.mjs` caught it, every state hidden).
   */
  ownsChildren: true,
} as const;

/** What `define` hands the setup: the element, with its declared attributes as props. */
interface ButtonHost extends HTMLElement {
  variant: string | null;
  appearance: string | null;
  scale: string | null;
  shape: string | null;
  pending: string | null;
  pendingLabel: string | null;
  pendingMark: string | null;
  doneLabel: string | null;
  dataVeraLook: string | null;
}

type Control = HTMLButtonElement | HTMLAnchorElement;

/**
 * **The control: the first `<button>` or `<a>` in the host, in tree order, not inside another custom element** (a
 * menu or a select written inside is that component's).
 */
const controlOf = (host: Element): Control | null => {
  for (const found of host.querySelectorAll('button, a')) {
    let nested = false;
    for (let at = found.parentElement; at !== null && at !== host; at = at.parentElement)
      if (at.localName.includes('-')) {
        nested = true;
        break;
      }
    if (!nested) return found as Control;
  }
  return null;
};

/** Nothing was written: the release leaves the attribute alone. */
const SKIP = 0;
/**
 * Writes one mark and returns what was there (null for absent), or SKIP when the value is null. One that says already what the host says is the host's: a server render wrote it, or a
 * page for its look before the script, and it follows the host from here.
 */
const mark = (control: Control, name: string, value: string | null): string | null | typeof SKIP => {
  if (value === null) return SKIP;
  const was = control.getAttribute(name);
  if (was === value) return null;
  control.setAttribute(name, value);
  return was;
};
/** Puts back what was there, only where the page has not written since. */
const unmark = (control: Control, name: string, value: string | null, was: string | null | typeof SKIP): void => {
  if (was === SKIP || control.getAttribute(name) !== value) return;
  if (was === null) control.removeAttribute(name);
  else control.setAttribute(name, was);
};

/**
 * **The marks the look keys on, written onto the control and taken off by the release**, so a swapped control carries
 * them and the old one is left as the author wrote it. The mark's value is the scale (`data-vera-button="sm"`), empty
 * where neither the host nor the page gives one; variant and appearance are written only for a known word.
 */
const marking = (host: ButtonHost, control: Control): (() => void) => {
  /** With no scale on the host, a size the page wrote on the control stays; with none there either, the mark is empty. */
  const scale = pick(SCALES, host.scale) ?? (control.hasAttribute('data-vera-button') ? null : '');
  const variant = pick(VARIANTS, host.variant);
  const appearance = pick(APPEARANCES, host.appearance);
  const shape = pick(SHAPES, host.shape);
  /** The host's look opt-out reaches the control, so every rule keys on the control alone. An author's own is theirs; one equal to the host's is the host's, as a server wrote it. */
  const look = host.dataVeraLook !== null && (control.getAttribute('data-vera-look') ?? host.dataVeraLook) === host.dataVeraLook ? host.dataVeraLook : null;
  const a = mark(control, 'data-vera-button', scale);
  const b = mark(control, 'data-vera-variant', variant);
  const c = mark(control, 'data-vera-appearance', appearance);
  const d = mark(control, 'data-vera-shape', shape);
  const e = mark(control, 'data-vera-look', look);
  return () => {
    unmark(control, 'data-vera-button', scale, a);
    unmark(control, 'data-vera-variant', variant, b);
    unmark(control, 'data-vera-appearance', appearance, c);
    unmark(control, 'data-vera-shape', shape, d);
    unmark(control, 'data-vera-look', look, e);
  };
};

/**
 * **The pending mark: an empty aria-hidden span inside the control, made when pending applies and removed when it
 * ends.** Its arrival is seen by no reader and no translator: in Chromium, Firefox and WebKit the control's
 * accessibility node changes only by its disabled state when pending applies, the mark present or arriving alike (a
 * visible span arriving the same way is seen), and an empty span carries no text to translate. The label stays in
 * place under it (the sheet makes it unseen), so the width cannot change and no word is swapped. Made only when needed
 * because one per served control cost creation 3.4 to 10.6 ms per 1000 buttons across the three engines.
 *
 * With `pending-mark="none"` (`drawn` false) there is no span, and the control's own mark says so, which the sheet leaves
 * the label alone by. Called again in the same wait, it writes only what changed.
 */
const draw = (control: Control, drawn: boolean): void => {
  const value = drawn ? '' : 'none';
  if (control.getAttribute('data-vera-pending') === value) return;
  control.setAttribute('data-vera-pending', value);
  if (!drawn) return erase(control);
  const mark = control.ownerDocument.createElement('span');
  mark.setAttribute('data-vera-part', 'pending');
  mark.setAttribute('data-vera-button-mark', '');
  mark.setAttribute('aria-hidden', 'true');
  control.append(mark);
};
const erase = (control: Control): void => control.querySelector(':scope > [data-vera-button-mark]')?.remove();

/**
 * **Pending: the control refuses a second press by every door, keeps its focus and its box, and the wait is said once.**
 * - `aria-disabled="true"`, never `disabled` (which drops focus, so the user is thrown to the body mid-action). An
 *   `aria-disabled` the author set is left as theirs.
 * - **`type` is never flipped.** A pending submit turned `type="button"` stops being the form's default button, so
 *   Enter in a field submits through the NEXT submit button. Instead a capture-phase `submit` listener on the window,
 *   ahead of every listener on the form, refuses a submit whose `submitter` is this control: a click, keyboard
 *   activation, implicit submission (its submitter is the default button) and `requestSubmit(control)` alike.
 * - A capture-phase `click` on the host refuses the press before the author's own handler on the control, since
 *   `aria-disabled` leaves the native click firing (and a link following its href). A link's middle press fires
 *   `auxclick`, not `click`, and opens it in a new tab: refused the same way. Its context menu's "Open in new tab" cannot be.
 * - Announced through `@verajs/hooks/announce`, as `<vera-spinner>` is: once, only when the wait outlasts the settle
 *   window, with the done label (if any) when it ends.
 */
const pendingOn = (host: ButtonHost, control: Control): (() => void) => {
  const win = host.ownerDocument.defaultView;
  const theirs = control.hasAttribute('aria-disabled');
  if (!theirs) control.setAttribute('aria-disabled', 'true');
  const refuse = (event: Event): void => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  const onMiddle = (event: Event): void => {
    if ((event as MouseEvent).button === 1) refuse(event);
  };
  const onSubmit = (event: Event): void => {
    if ((event as SubmitEvent).submitter === control) refuse(event);
  };
  host.addEventListener('click', refuse, true);
  host.addEventListener('auxclick', onMiddle, true);
  win?.addEventListener('submit', onSubmit, true);
  return () => {
    host.removeEventListener('click', refuse, true);
    host.removeEventListener('auxclick', onMiddle, true);
    win?.removeEventListener('submit', onSubmit, true);
    erase(control);
    control.removeAttribute('data-vera-pending');
    control.removeAttribute('data-vera-speaks');
    if (!theirs && control.getAttribute('aria-disabled') === 'true') control.removeAttribute('aria-disabled');
  };
};

/** What the wait is called now, and what is said at its end. */
const labelsOf = ({ pendingLabel, doneLabel }: ButtonHost): [string, { done?: string }] => [pendingLabel ?? 'Loading', doneLabel === null || doneLabel === '' ? {} : { done: doneLabel }];

/** Development: the warnings this host and its control call for. Each code is named literally at its call. */
const warn = (host: ButtonHost, control: Control | null): void => {
  const subject = `<${host.localName}>`;
  if (host.hasAttribute('href'))
    console.warn(diagnostic('button', subject, 'button-href-on-host', __DEV__ && PROSE['button-href-on-host']()));
  if (control === null) {
    console.warn(diagnostic('button', subject, 'button-no-control', __DEV__ && PROSE['button-no-control']()));
    return;
  }
  warnName(control, subject);
};

/**
 * **The current control, kept true while connected**: one observer of the host's subtree, childList only (a button's
 * subtree is small, and a control may arrive anywhere inside it after connect), writing the control into `current`
 * only when it changes. Returns the release.
 */
const tracking = (host: Element, set: (control: Control | null) => void): (() => void) | undefined => {
  const win = host.ownerDocument.defaultView;
  if (win === null) return undefined;
  const observer = new win.MutationObserver(() => set(controlOf(host)));
  observer.observe(host, { childList: true, subtree: true });
  set(controlOf(host));
  return () => observer.disconnect();
};

/**
 * The setup: no render (the children are the author's). The host takes its own mark (the sheet's `display: contents`
 * keys on it, never the tag), and each concern is its own effect on the CURRENT control, so a control the page swaps
 * (a framework re-render) gets the marks, the pending mark and the listeners, and the old one is released first.
 */
export const setup = (host: ButtonHost) => {
  if (isServer()) {
    /** The marks go out with the page, so the control has its look before the script comes, and with none. */
    const served = controlOf(host);
    if (served !== null) marking(host, served);
    return undefined;
  }
  host.setAttribute('data-vera-button-host', '');
  const control = signal<Control | null>(null);
  let waiting: { at: Control; label: string; wait: Wanted; end: () => void } | null = null;
  const stop = (): void => {
    const was = waiting;
    waiting = null;
    was?.end();
  };
  effect(
    () => {
      adoptOwnSheet(host, SHEET, RULES);
      const off = tracking(host, (found) => {
        if (found !== untrack(() => control.value)) control.value = found;
      });
      return () => {
        off?.();
        stop();
      };
    },
    { timing: 'layout' },
  );
  effect(() => {
    const at = control.value;
    return at === null ? undefined : marking(host, at);
  });
  /**
   * One wait for as long as it is pending on the same control: no cleanup of its own, since `pending` written again with another value,
   * or a label that changes, would make the mark again. The effect above ends it when the host goes.
   */
  effect(() => {
    const at = host.pending === null ? null : control.value;
    if (at === null) {
      /** What is said at the end may be written in the step that ends it. */
      waiting?.wait.change(waiting.label, labelsOf(host)[1]);
      return stop();
    }
    const labels = labelsOf(host);
    const drawn = host.pendingMark !== 'none';
    if (waiting?.at !== at) stop();
    draw(at, drawn);
    /** Words of its own, and not the default, which says less than a labeled spinner in it: announce lets the control speak for what is inside. */
    at.toggleAttribute('data-vera-speaks', Boolean(host.pendingLabel));
    if (waiting !== null) {
      waiting.label = labels[0];
      return waiting.wait.change(...labels);
    }
    const off = pendingOn(host, at);
    const wait = want(at, ...labels);
    waiting = {
      at,
      label: labels[0],
      wait,
      end: () => {
        wait.release();
        off();
      },
    };
  });
  if (__DEV__)
    effect(() => {
      const at = control.value;
      const win = host.ownerDocument.defaultView;
      if (win === null) return undefined;
      /** Read a task after connect, so a framework that fills the control's label in its own effect has run first. */
      const timer = win.setTimeout(() => warn(host, at), 0);
      return () => win.clearTimeout(timer);
    });
  return undefined;
};
