/**
 * **The `./plain` entry: a pasted code cleaned, `otpcomplete`, autosubmit, the lit box and a button that shows a masked code, on your own `<input data-vera-otp-input>`, with no element of
 * ours and no core.** The look is `otp-input.css`, which the page links and which draws the boxes with no script. An input has nothing written on it, and nothing listening to it, until
 * somebody is in it. Importing this listens (its one side effect); `adopt(root)` in a shadow root.
 */
import { listenIn } from '@verajs/components-utils';
import { watchCodes } from './otp-input/checks.js';
import { codeOf, EDITS, isFocused, litAt, TYPED } from './otp-input/code.js';
import { AUTOSUBMIT, HOST, INPUT, LIT, MASKED, REVEAL, SHOWN } from './otp-input/mark.js';

const KEY = '_$veraOtpInputPlain$';
/** On an input, by whichever copy of this file served it: what takes a reset of its form. */
interface Served extends HTMLInputElement { _$veraOtpInputCode$?: (event: Event) => void }

const isServed = (input: HTMLInputElement): boolean => input.matches(INPUT) && TYPED.test(input.type) && input.closest(HOST) === null;

/** Shows a masked code or hides it, and says so on the page's button for it. */
const show = (input: HTMLInputElement, on: boolean): void => {
  if (!input.toggleAttribute(SHOWN, on) && on) return;
  for (const button of (input.getRootNode() as Document | ShadowRoot).querySelectorAll(REVEAL)) if (button.getAttribute('aria-controls') === input.id) button.setAttribute('aria-pressed', String(on));
};

/** Serves `input` from now on, while it has its mark. */
const serve = (input: Served, held?: string): void => {
  if (input._$veraOtpInputCode$ || !isServed(input)) return;
  const doc = input.ownerDocument;
  const { style } = input;
  /** What of ours is on it follows the page's own attributes. */
  const refresh = (): void => {
    if (input.hasAttribute(SHOWN) && !(input.matches(MASKED) && isServed(input))) show(input, false);
    const at = isServed(input) ? litAt(input) : '';
    if (at === '') doc.removeEventListener('selectionchange', refresh);
    else doc.addEventListener('selectionchange', refresh);
    if (style.getPropertyValue(LIT) !== at) {
      style.setProperty(LIT, at);
      if (input.getAttribute('style') === '') input.removeAttribute('style');
    }
    observer.takeRecords();
  };
  const observer = new MutationObserver(refresh);
  observer.observe(input, { attributeFilter: ['data-vera-otp-input', 'data-vera-masked', 'maxlength', 'style', 'type'] });
  const code = codeOf(input, input, () => input.matches(AUTOSUBMIT), refresh, held);
  const on = (event: Event): void => void (isServed(input) && code.on(event));
  input._$veraOtpInputCode$ = on;
  for (const type of EDITS) input.addEventListener(type, on);
  /** Every engine fires `selectionchange` at the document for a light input; the input hears it in a shadow root. */
  for (const type of ['focusin', 'focusout', 'selectionchange']) input.addEventListener(type, refresh);
  if (isFocused(input)) refresh();
};

/** Heard in capture, so an input is served before the event is at it. */
const onEvent = (event: Event): void => {
  if (event.type === 'reset') for (const control of (event.target as HTMLFormElement).elements) (control as Served)._$veraOtpInputCode$?.(event);
  const input = event.target as Served;
  /** A password manager writes with no focus and tells after it: what was there is the page's own value. */
  if (input.matches?.(INPUT)) serve(input, event.type === 'input' ? input.defaultValue : undefined);
};

/** After the page's own listeners, which may refuse the press. */
const onPress = (event: Event): void => {
  const button = (event.target as Element).closest?.(REVEAL);
  if (event.defaultPrevented || !button) return;
  const input = (button.getRootNode() as Document | ShadowRoot).getElementById(button.getAttribute('aria-controls')!) as HTMLInputElement | null;
  if (!input?.matches(MASKED) || !isServed(input)) return;
  /** A button with no `type` would submit. */
  event.preventDefault();
  serve(input);
  show(input, !input.hasAttribute(SHOWN));
};

/** Serves `root` (a document or a shadow root), once. `otp-input.css` is yours to link in it. */
export const adopt = (root: Document | ShadowRoot): void => {
  if (!listenIn(root, KEY, ['focusin', 'beforeinput', 'input', 'reset'], onEvent)) return;
  root.addEventListener('click', onPress);
  if (root.activeElement?.matches(INPUT)) serve(root.activeElement as Served);
  if (__DEV__) watchCodes(root);
};

if (typeof document !== 'undefined') adopt(document);

export type { OtpCompleteDetail } from './types.js';
