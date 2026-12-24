import { place } from './place.js';

/** While the text can be read, nothing may send it out to be checked, or change it. */
const KEPT = [
  ['spellcheck', 'false'],
  ['autocapitalize', 'off'],
  ['autocorrect', 'off'],
] as const;

/** Switches a password input to text and back, and says which on `button`. `hide` does nothing to a hidden one. */
export type Revealer = { set: (shown: boolean) => void; hide: () => void };
export const revealer = (input: HTMLInputElement, button: Element): Revealer => {
  let before: (string | null)[] | null = null;
  const set = (shown: boolean): void => {
    if (shown && before === null) {
      before = KEPT.map(([name]) => input.getAttribute(name));
      for (const [name, value] of KEPT) input.setAttribute(name, value);
    }
    input.type = shown ? 'text' : 'password';
    if (!shown && before !== null) {
      KEPT.forEach(([name, value], i) => {
        const was = before?.[i] ?? null;
        /** One the page has written meanwhile is the page's. */
        if (input.getAttribute(name) !== value) return;
        if (was === null) input.removeAttribute(name);
        else input.setAttribute(name, was);
      });
      before = null;
    }
    button.setAttribute('aria-pressed', String(shown));
  };
  return { set, hide: () => void (input.type !== 'password' && set(false)) };
};

/**
 * **Reveal, while `reveal` is set on a password input**: a real button after the input, in the tab order, named by
 * `reveal-label` (default "Show password") with `aria-pressed` for its state, that switches the input between
 * `password` and `text`. The input is a password field again before anything could keep its text: on the form's
 * `submit` (before the browser builds what it saves, so form history and the save-password prompt see a password),
 * on `pagehide` (so the back-forward cache keeps a hidden one), and when reveal ends. The form is matched at the event,
 * on the input's root: an input may be placed in its form after this ran. `form.submit()` fires no `submit`, and
 * `formdata` is not used: a page that reads `new FormData(form)` at each key fires it too. Returns the release.
 */
export const revealing = (input: HTMLInputElement, label: string): (() => void) => {
  const doc = input.ownerDocument;
  const win = doc.defaultView;
  const button = doc.createElement('button');
  button.type = 'button';
  button.setAttribute('data-vera-part', 'reveal');
  button.setAttribute('data-vera-input', '');
  button.setAttribute('aria-label', label);
  button.setAttribute('aria-pressed', 'false');
  const { set, hide } = revealer(input, button);
  const onClick = (): void => {
    set(input.type === 'password');
    /** The caret stays where the user left it: a type switch keeps the selection on every engine, focus only moves. */
    input.focus();
  };
  const onSubmit = (event: Event): void => {
    if (event.target === input.form) hide();
  };
  const root = input.getRootNode();
  place(input, button);
  button.addEventListener('click', onClick);
  /** In capture: a page may stop the event on its way up. */
  root.addEventListener('submit', onSubmit, true);
  win?.addEventListener('pagehide', hide);
  return () => {
    hide();
    button.removeEventListener('click', onClick);
    root.removeEventListener('submit', onSubmit, true);
    win?.removeEventListener('pagehide', hide);
    button.remove();
  };
};
