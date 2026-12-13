/**
 * **Serving the author's own `<input type="checkbox">` from an element around it**, for `<vera-checkbox>` and
 * `<vera-switch>`: find the input, mark it, follow a swap, and say in development what is wrong, a task later. What
 * each element adds (mixed, the switch's semantics) and what it says (its own codes) are its own.
 *
 * The input is REQUIRED and read where it is, never moved: there is no default render, because a control the script
 * made would be no control before the script runs.
 */
import { borrow, type Borrowed } from './borrow.js';
import type { CheckableServed } from './types.js';

/**
 * **The input served: the first `<input>` of type checkbox in the host, in tree order, not inside another custom
 * element** (a component written inside is that component's).
 */
export const checkableIn = (host: Element): HTMLInputElement | null => {
  for (const input of host.querySelectorAll('input')) {
    if (input.type !== 'checkbox') continue;
    let nested = false;
    for (let at = input.parentElement; at !== null && at !== host; at = at.parentElement)
      if (at.localName.includes('-')) {
        nested = true;
        break;
      }
    if (!nested) return input;
  }
  return null;
};

/**
 * **The current input, kept true while connected** (input's way): while none is served, one observer of the host's
 * whole subtree, since the input may arrive anywhere inside (a renderer appends a label, then the input into it); once
 * found, only its parent chain up to the host, childList only, so the label's own text changing never wakes it. An
 * input whose `type` the page changes in place, to or from checkbox, is not re-served: the type is read when the input
 * is found (as `<vera-input>` reads its own), so swap the element instead. Each input found is served by `serve` and
 * the one before released first, with no signal between: the tracking serves directly. Returns the release.
 *
 * `check` is development's: called a task after the input settles (so a `<vera-field>` around it, which labels the
 * input in its own effect, has run), with the input served or null. A function the caller declares once, never a
 * closure per element: it is handed the host, so production builds nothing for it.
 */
export const trackCheckable = <H extends Element>(
  host: H,
  served: CheckableServed,
  serve: (input: HTMLInputElement) => () => void,
  check: (host: H, input: HTMLInputElement | null) => void,
): (() => void) | undefined => {
  const win = host.ownerDocument.defaultView;
  if (win === null) return undefined;
  const observer = new win.MutationObserver(() => track(false));
  const track = (first: boolean): void => {
    const input = checkableIn(host);
    const changed = input !== served.input;
    if (changed) {
      served.release?.();
      served.input = input;
      served.release = input === null ? undefined : serve(input);
    }
    if (__DEV__ && (first || changed)) {
      win.clearTimeout(served.timer);
      served.timer = win.setTimeout(() => {
        served.timer = undefined;
        check(host, served.input);
      }, 0);
    }
    observer.disconnect();
    if (input === null) {
      observer.observe(host, { childList: true, subtree: true });
      return;
    }
    for (let at = input.parentNode; at !== null; at = at.parentNode) {
      observer.observe(at, { childList: true });
      if (at === host) break;
    }
  };
  track(true);
  return () => {
    observer.disconnect();
    if (__DEV__) win.clearTimeout(served.timer);
    served.timer = undefined;
    served.release?.();
    served.input = null;
    served.release = undefined;
  };
};

/**
 * **The mark, on the served input; given back to what the author wrote.** The look keys on the mark (`mark`, the
 * element's `data-vera-<name>`), and the host's look opt-out (`look`, read from the host when the input is served)
 * reaches the input, so every rule keys on the input alone; an opt-out the author wrote on the input is theirs. Written
 * through `borrow()`, and the record is returned so the element writes its own marks on it (the switch's semantics):
 * `giveBack()` returns each only where it is still as written, so an opt-out the page sets on the input afterwards (as
 * the README says to) outlasts a release.
 */
export const markCheckable = (input: HTMLInputElement, mark: string, look: string | null): Borrowed => {
  const marks = borrow();
  marks.write(input, mark, '');
  if (look !== null && !input.hasAttribute('data-vera-look')) marks.write(input, 'data-vera-look', look);
  return marks;
};
