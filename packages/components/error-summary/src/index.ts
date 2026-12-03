/**
 * **@vera-components/error-summary: GOV.UK's error summary on the form you write, with no element of its own.** A press of a
 * submit button (Enter in a field presses the form's first one) on an invalid form is refused here, before the browser would
 * refuse it with a bubble: the author's `[data-vera-error-summary]` lists a link per invalid field and takes focus.
 * Importing it installs the look and one listener set on the document; `adopt(root)` does the same for a shadow root, whose
 * `reset` never reaches the document.
 *
 * The press and not `invalid`, because `invalid` also fires for a script's silent `checkValidity()`, which must move nothing.
 * There is no live region: focus moves to the summary. GOV.UK also puts `role="alert"` inside it; which is heard better was not
 * tested with a screen reader, and the role is the author's to write.
 */
import { adoptOwnSheet, nextId } from '@verajs/components-utils';
import { warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { allValid, entries, questionOf } from './entries.js';
import { LOOK, SHEET } from './sheet.js';

/** A root's key for "listening", shared by every copy of this package: a `_$…$` name the minifier leaves alone. */
const LISTENING = '_$veraErrorSummaryOn$';

/** The form's summary: one inside it, else the one whose attribute holds the form's id. `getAttribute`: a field may be named `id`. */
const boxOf = (form: HTMLFormElement): HTMLElement | undefined => {
  if (!form.isConnected) return undefined;
  const id = form.getAttribute('id') || null;
  const boxes = [...(form.getRootNode() as ParentNode).querySelectorAll<HTMLElement>('[data-vera-error-summary]')];
  return boxes.find((box) => form.contains(box)) ?? boxes.find((box) => id !== null && box.getAttribute('data-vera-error-summary') === id);
};

/** The control's id, giving it one when it has none: a link needs something to point at. */
const idOf = (control: Element): string => {
  if (control.id === '') {
    const root = control.getRootNode() as Document | ShadowRoot;
    do control.id = nextId('vu');
    while (root.getElementById(control.id) !== control);
  }
  return control.id;
};

/** Development only: a container nothing names, and a field no link can reach (a closed `<details>` opens by itself). */
const warnings = (box: HTMLElement, listed: readonly [Element, string][]): void => {
  if (!box.hasAttribute('aria-labelledby') && !box.hasAttribute('aria-label'))
    warnOnce('error-summary', `<${box.localName}>`, 'error-summary-unnamed', __DEV__ && PROSE['error-summary-unnamed'](), box);
  for (const [control] of listed)
    if (control.checkVisibility?.() === false && control.closest('details:not([open]),[hidden="until-found"]') === null)
      warnOnce('error-summary', `#${control.id}`, 'error-summary-unreachable', __DEV__ && PROSE['error-summary-unreachable'](), control);
};

/**
 * Checks `form` and shows its summary: for a `novalidate` form or a submit a script starts.
 *
 * @return Whether the form is valid; when it is, the summary is hidden
 */
export const summarize = (form: HTMLFormElement): boolean => {
  /** Fires `invalid` at each control, which is how `<vera-field>` learns to show its error; those are read after it. */
  const valid = form.checkValidity();
  const box = boxOf(form);
  if (box === undefined) return valid;
  if (valid) {
    box.hidden = true;
    return true;
  }
  const doc = box.ownerDocument;
  const list = box.querySelector(':scope>:is(ul,ol)') ?? box.querySelector('ul,ol') ?? box.appendChild(doc.createElement('ul'));
  const listed = entries(form);
  list.replaceChildren(
    ...listed.map(([control, text]) => {
      const link = doc.createElement('a');
      link.setAttribute('href', `#${idOf(control)}`);
      link.textContent = text;
      const item = doc.createElement('li');
      item.append(link);
      return item;
    }),
  );
  if (__DEV__) warnings(box, listed);
  if (!box.hasAttribute('tabindex')) box.tabIndex = -1;
  box.hidden = false;
  /** A task later: `<vera-field>` may have queued its own focus on the first invalid control, and the last one stands. */
  (doc.defaultView ?? globalThis).setTimeout(() => box.focus(), 0);
  return false;
};

/** The pressed element that matches: along the event's own path, since a press may land in a shadow root inside it (an icon's). */
const pressed = <T extends Element>(event: Event, selector: string): T | undefined =>
  event.composedPath().find((node): node is T => (node as Node).nodeType === 1 && (node as Element).matches(selector));

/** The element a link's hash names, as written or decoded (`#caf%c3%a9`). */
const targetOf = (link: Element): HTMLElement | null => {
  const root = link.getRootNode() as Document | ShadowRoot;
  const id = (link.getAttribute('href') as string).slice(1);
  const found = root.getElementById(id);
  if (found !== null) return found;
  try {
    return root.getElementById(decodeURIComponent(id));
  } catch {
    /** A bare percent sign: it names nothing. */
    return null;
  }
};

const onClick = (event: Event): void => {
  if (event.defaultPrevented) return;
  const link = pressed(event, '[data-vera-error-summary] a[href^="#"]');
  if (link !== undefined) {
    const { ctrlKey, metaKey, shiftKey } = event as MouseEvent;
    if (ctrlKey || metaKey || shiftKey) return;
    const control = targetOf(link);
    control?.focus({ preventScroll: true });
    /** One that cannot take focus yet is left to the browser's own navigation, which opens a closed `<details>` around it. */
    if (control === null || (link.getRootNode() as Document | ShadowRoot).activeElement !== control) return;
    event.preventDefault();
    /** The question, not the field alone: a browser stops at the field's edge, with the label above it out of view. */
    questionOf(control).scrollIntoView?.();
    return;
  }
  const submitter = pressed<HTMLButtonElement>(event, 'button,input');
  const form = submitter?.form;
  if (submitter === undefined || form == null || !['submit', 'image'].includes(submitter.type)) return;
  if (form.noValidate || submitter.formNoValidate) return;
  check(form, event);
};

/** The form is about to be sent: its summary, where it has one, in place of the browser's own bubble. */
const check = (form: HTMLFormElement, event: Event): void => {
  const box = boxOf(form);
  if (box === undefined) return;
  if (allValid(form)) {
    box.hidden = true;
    return;
  }
  /** Before the check: `<vera-field>` moves no focus for a canceled press. */
  event.preventDefault();
  summarize(form);
};

/** The fields whose Enter sends a form with no submit button, where there is only one of them (implicit submission). */
const IMPLICIT = /^(?:text|search|url|tel|email|password|date|month|week|time|datetime-local|number)$/;
const implicit = (node: Element): boolean => node.localName === 'input' && IMPLICIT.test((node as HTMLInputElement).type);
/** Enter in a form with no submit button sends it with no click: the same check as a press. With one, Enter is that button's click. */
const onKeyDown = (event: Event): void => {
  const { key, isComposing } = event as KeyboardEvent;
  if (event.defaultPrevented || key !== 'Enter' || isComposing) return;
  const field = event.composedPath()[0] as HTMLInputElement;
  const form = implicit(field) ? field.form : null;
  if (form == null || form.noValidate) return;
  const all = [...form.elements];
  if (all.some((each) => (each.localName === 'button' || each.localName === 'input') && /^(?:submit|image)$/.test((each as HTMLInputElement).type))) return;
  if (all.filter(implicit).length > 1) return;
  check(form, event);
};

const onReset = (event: Event): void => {
  const box = event.defaultPrevented ? undefined : boxOf(event.composedPath()[0] as HTMLFormElement);
  if (box !== undefined) box.hidden = true;
};

/** Adopts the look and listens in `root` (a document or a shadow root), once. */
export const adopt = (root: Document | ShadowRoot): void => {
  adoptOwnSheet(root, SHEET, LOOK);
  const holder = root as unknown as Record<string, unknown>;
  if (holder[LISTENING] === true) return;
  holder[LISTENING] = true;
  root.addEventListener('click', onClick);
  root.addEventListener('keydown', onKeyDown);
  root.addEventListener('reset', onReset);
};

if (typeof document !== 'undefined') adopt(document);
