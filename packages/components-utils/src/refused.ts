/**
 * **What a blocked submit says of the page's own list, one with a plain form's mark**: its controls are hidden, so the browser refuses the form and can show no message at them. Their `invalid` is answered here: the
 * control's own message in a line after the list, and the focus on the list where it is the first thing wrong, as the browser's own answer goes. A page or a field that prevented the event first
 * says it itself.
 *
 * `invalid` is told of a quiet `checkValidity()` too, and the platform tells the two apart by nothing. So it is answered while a press or an Enter submits the form, or `reportValidity(list)`
 * asks, and otherwise left alone.
 */
import { nextId } from './next-id.js';
import { onReset } from './on-reset.js';
import { beside, listenFor } from './outlives.js';
import { ownValidity } from './own-validity.js';

/** What a press submits a form with. Enter in a field presses the form's button too, where it has one. */
const SUBMITS = 'button:not([type="button" i],[type="reset" i]),input:is([type="submit" i],[type="image" i])';

/** What a required control left empty asks. `own` is false where the browser asks it too, of a control that is still `required`. `row` has the focus at a blocked submit. */
export type Missing = { message: string; own: boolean; control: HTMLInputElement; row: HTMLElement | null };

/** A host's validity, held and said for it: `hold` sets what is missing or clears it, `report` runs a `reportValidity`. */
export type Refused = { hold: (missing: Missing | null) => void; report: (ask: () => boolean) => boolean; release: () => void };

/** `mark` is written on the line, for the look; `heard` is what the controls are in, or the one control. */
export const refused = (list: HTMLElement, mark: string, heard: Element = list): Refused => {
  const doc = list.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const root = list.getRootNode();
  let missing: Missing | null = null;
  /** The control our words are on, and how they are set: a message of the page's on it is left. */
  let on: { control: HTMLInputElement; say: (message: string) => void } | null = null;
  let line: HTMLElement | null = null;
  let takeOut = (): void => {};
  /** Whether `aria-invalid` is ours. */
  let marked = false;
  let focusing = 0;
  /** The form that is being submitted in this task, or the list itself while it is asked aloud. */
  let asked: Element | null = null;

  const drop = (): void => {
    if (line === null) return;
    const { id } = line;
    line = null;
    takeOut();
    /** Our id alone, whatever the page has written beside it since. */
    const left = (list.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((each) => each !== '' && each !== id);
    if (left.length === 0) list.removeAttribute('aria-describedby');
    else list.setAttribute('aria-describedby', left.join(' '));
    if (marked && list.getAttribute('aria-invalid') === 'true') list.removeAttribute('aria-invalid');
    marked = false;
  };
  const hold = (now: Missing | null): void => {
    missing = now;
    if (on !== null && on.control !== now?.control) {
      on.say('');
      on = null;
    }
    if (now === null) return drop();
    on ??= { control: now.control, say: ownValidity(now.control) };
    on.say(now.own ? now.message : '');
  };
  const show = (text: string): void => {
    if (line === null) {
      line = doc.createElement('p');
      line.id = nextId('vre');
      line.setAttribute('data-vera-part', 'error');
      line.setAttribute(mark, '');
      line.setAttribute('role', 'alert');
      takeOut = beside(list, line, drop);
      const others = list.getAttribute('aria-describedby');
      list.setAttribute('aria-describedby', others ? `${others} ${line.id}` : line.id);
      if (!list.hasAttribute('aria-invalid')) {
        list.setAttribute('aria-invalid', 'true');
        marked = true;
      }
    }
    /** In the page first: an alert says what changes in it. */
    line.textContent = text;
  };

  const submits = (event: Event): void => {
    const at = event.target as Element;
    const by = event.type === 'click' ? at.closest?.<HTMLButtonElement>(SUBMITS) : (event as KeyboardEvent).key === 'Enter' && at.localName === 'input' ? (at as HTMLInputElement) : null;
    if (!by?.form) return;
    asked = by.form;
    win.setTimeout(() => (asked = null), 0);
  };
  const onInvalid = (event: Event): void => {
    const control = event.target as HTMLInputElement;
    if (event.defaultPrevented || asked === null || (asked !== list && asked !== control.form)) return;
    event.preventDefault();
    const first = control.form === null || [...control.form.elements].find((each) => each.localName !== 'fieldset' && each.matches(':invalid')) === control;
    /** Several of its controls are told in turn: the first is said. */
    if (missing === null || control === missing.control || line === null) show(control.validationMessage);
    if (!first) return;
    /** A task later: the browser puts the focus on the next one that it can show a message at. */
    win.clearTimeout(focusing);
    focusing = win.setTimeout(() => missing?.row?.focus(), 0);
  };
  const stopReset = onReset(list, () => missing?.control.form, drop, listenFor);
  const ends = ['click', 'keydown'].map((type) => listenFor(list, root, type, submits, { capture: true }));
  /** It does not bubble. */
  heard.addEventListener('invalid', onInvalid, true);
  return {
    hold,
    report: (ask) => {
      asked = list;
      try {
        return ask();
      } finally {
        asked = null;
      }
    },
    release: () => {
      hold(null);
      win.clearTimeout(focusing);
      stopReset();
      for (const end of ends) end();
      heard.removeEventListener('invalid', onInvalid, true);
    },
  };
};
