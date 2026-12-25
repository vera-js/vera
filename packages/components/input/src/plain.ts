/**
 * **The `./plain` entry: clear, reveal, a caps-lock hint and a key that goes to the field, on your own `<input data-vera-input>`, with no element of ours and no core.** The look
 * is `input.css`, which the page links, and an input with none of these needs nothing else. The buttons are the page's own, beside the input in an element of its own
 * (`data-vera-input-box`), so nothing is ever put there, and one set of listeners on the document serves every one. Importing this listens (its one side effect); `adopt(root)` in
 * a shadow root.
 */
import { announce } from '@verajs/hooks/announce';
import { adoptText, ariaShortcut, composing, listenAbove, listenIn, platformOf, type PlainText, shortcutPress } from '@verajs/components-utils';
import { capsOn } from './input/caps.js';
import { watchInputs } from './input/checks.js';
import { clear, stateOf } from './input/clear.js';
import { clearShown, escapeClears } from './input/decide.js';
import { BOX, INPUT, SHORTCUT } from './input/mark.js';
import { revealer } from './input/reveal.js';
import { takesFocus, typedIn } from './input/shortcut.js';
import type { Revealer } from './types.js';

const KEY = '_$veraInputPlain$';
/** On an input, by whichever copy of this file served it: what shows its password, whether Caps Lock was said in this focus, and the `aria-keyshortcuts` we wrote. */
interface Served extends HTMLInputElement { _$veraInputReveal$?: Revealer; _$veraInputSpoken$?: boolean; _$veraInputKeys$?: string | undefined }
/** On a root: the shortcut now held down, whose repeats come to the input and are not typed in it. */
type Root = (Document | ShadowRoot) & { _$veraInputHeld$?: ((event: KeyboardEvent) => boolean) | undefined };

const inputBy = (part: Element | null | undefined): Served | null => part?.closest(BOX)?.querySelector<Served>(INPUT) ?? null;
const partBy = (input: Element, name: string): HTMLElement | null => input.closest(BOX)?.querySelector<HTMLElement>(`:scope > [data-vera-part="${name}"]`) ?? null;
const pressedPart = (event: Event, name: string): Element | null => (event.target as Element).closest?.(`${BOX}>[data-vera-part="${name}"]`) ?? null;

const isApple = (doc: Document): boolean => platformOf(doc.defaultView?.navigator ?? {}) === 'apple';

const onPress = (event: Event): void => {
  if (event.defaultPrevented) return;
  const input = inputBy(pressedPart(event, 'clear'));
  /** Asked again: nothing says that the page has made the input read-only or disabled since, and then the deletion would be another field's. */
  if (input !== null && clearShown(stateOf(input))) clear(input);
  const button = pressedPart(event, 'reveal');
  const secret = inputBy(button);
  if (secret === null || (secret.type !== 'password' && !secret._$veraInputReveal$)) return;
  (secret._$veraInputReveal$ ??= revealer(secret, button!)).set(secret.type === 'password');
  /** The caret stays where the user left it: a type switch keeps the selection on every engine, focus only moves. */
  secret.focus();
};
/** A press on the clear button never takes focus from the input, so a page's blur handler does not run before the clear. */
const onDown = (event: Event): void => void (inputBy(pressedPart(event, 'clear')) !== null && event.preventDefault());

const onEscape = (event: KeyboardEvent): void => {
  const input = event.target as Served;
  if (event.key !== 'Escape' || event.defaultPrevented || composing(event) || !input.matches?.(INPUT) || partBy(input, 'clear') === null || !escapeClears(input.type, stateOf(input))) return;
  event.preventDefault();
  clear(input);
};

/** Heard in capture, whatever the page stops on its way. */
const onEvent = (event: Event): void => {
  /** Before the browser builds what it saves, so form history and the save-password prompt see a password. */
  if (event.type === 'submit') for (const control of (event.target as HTMLFormElement).elements) (control as Served)._$veraInputReveal$?.hide();
  if (event.type === 'submit') return;
  const input = event.target as Served;
  const hint = input.matches?.(INPUT) ? partBy(input, 'caps-lock') : null;
  if (hint === null) return;
  const on = event.type !== 'focusout' && capsOn(event as KeyboardEvent, hint);
  if (on === null) return;
  hint.hidden = !on;
  if (event.type === 'focusout') input._$veraInputSpoken$ = false;
  if (!on || input._$veraInputSpoken$) return;
  input._$veraInputSpoken$ = true;
  announce(input, hint.textContent!.trim());
};

/** So the back-forward cache keeps a hidden one. */
const onPagehide = (root: Document | ShadowRoot): void => {
  for (const input of root.querySelectorAll<Served>(INPUT)) input._$veraInputReveal$?.hide();
};

/** The key of the first input that can be reached. One the page prevented, or that somebody types, is left alone. */
const onKey = (root: Root, event: KeyboardEvent): void => {
  if (event.defaultPrevented || composing(event)) return;
  if (!event.repeat) {
    root._$veraInputHeld$ = undefined;
    const doc = root.ownerDocument ?? (root as Document);
    for (const input of root.querySelectorAll<Served>(`${INPUT}[${SHORTCUT}]`)) {
      const said = ariaShortcut(input.getAttribute(SHORTCUT)!, isApple(doc));
      const pressed = said === null ? null : shortcutPress(said, isApple(doc), true);
      if (!pressed?.(event)) continue;
      if (typedIn(event, doc)) return;
      if (!takesFocus(input)) continue;
      root._$veraInputHeld$ = pressed;
      break;
    }
  }
  if (root._$veraInputHeld$?.(event)) event.preventDefault();
};

/** What says the key: `aria-keyshortcuts` where the page wrote none, and the page's own hint, shown. */
const tell = (input: Served, said: string | null): void => {
  const own = input.getAttribute('aria-keyshortcuts');
  if (own === null || own === input._$veraInputKeys$) {
    if (said === null) input.removeAttribute('aria-keyshortcuts');
    else input.setAttribute('aria-keyshortcuts', said);
    input._$veraInputKeys$ = said ?? undefined;
  }
  const hint = partBy(input, 'shortcut');
  if (hint === null) return;
  hint.hidden = said === null;
  /** The input says the key itself, and in a `<label>` the hint would be the end of its name. */
  hint.setAttribute('aria-hidden', 'true');
};
const KEYS: PlainText<Served> = {
  key: '_$veraInputKey$',
  heard: 'vera-input-heard',
  selector: `${INPUT}[${SHORTCUT}]`,
  tag: 'vera-input',
  names: ['data-vera-input', SHORTCUT],
  write: (input) => tell(input, ariaShortcut(input.getAttribute(SHORTCUT)!, isApple(input.ownerDocument))),
  gone: (input) => tell(input, null),
};

/** Serves `root` (a document or a shadow root), once. `input.css` is yours to link in it. */
export const adopt = (root: Document | ShadowRoot): void => {
  if (!listenIn(root, KEY, ['submit', 'keydown', 'keyup', 'focusout'], onEvent)) return;
  /** After the page's own listeners, which may refuse the press or the key. */
  root.addEventListener('click', onPress);
  root.addEventListener('mousedown', onDown);
  root.addEventListener('keydown', onEscape as EventListener);
  listenAbove(root, 'pagehide', onPagehide);
  listenAbove(root, 'keydown', onKey);
  adoptText(root, KEYS);
  if (__DEV__) watchInputs(root);
};

if (typeof document !== 'undefined') adopt(document);
