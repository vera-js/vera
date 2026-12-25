/**
 * **The `./plain` entry: mixed as an attribute, on your own `<input type="checkbox" data-vera-checkbox>`, with no element of ours around it and no core.**
 * The look is `checkbox.css` alone; a page with no mixed box needs no script. Importing this listens once on the document (its one side effect), and
 * `adopt(root)` in a shadow root.
 *
 * An input has a property for mixed and no attribute, so `data-vera-indeterminate` sets it. A click on a mixed box is the platform's: it clears mixed and flips
 * `checked`, and restores both when a listener cancels it. So the attribute goes at the input's own `input` event, which only a click that was not canceled fires.
 */
import { listenIn } from '@verajs/components-utils';
import { ANIMATION, MIXED, NAME } from './checkbox/sheet.plain.js';
import { watchMarks } from './checkbox/checks.js';

/** On a root: it is listened to. On an input: it was mixed once, and hears its attribute go. Either by whichever copy of this file came first. */
const LISTENING = '_$veraCheckboxPlain$';

const tell = (input: HTMLInputElement): void => {
  input.indeterminate = input.matches(MIXED);
  const held = input as unknown as Record<string, unknown>;
  if (held[LISTENING]) return;
  held[LISTENING] = true;
  new MutationObserver(() => tell(input)).observe(input, { attributeFilter: [NAME] });
};

const onEvent = (event: Event): void => {
  const input = event.target as HTMLInputElement;
  if (event.type === 'input') {
    if (!input.indeterminate && input.matches(MIXED)) input.removeAttribute(NAME);
  } else if ((event as AnimationEvent).animationName === ANIMATION) tell(input);
};

/** Listens in `root` (a document or a shadow root); asked again, what was added since. `checkbox.css` is yours to link in it. */
export const adopt = (root: Document | ShadowRoot): void => {
  const first = listenIn(root, LISTENING, ['input', 'animationstart'], onEvent);
  /** Sent by a server, or added before this file came. */
  for (const input of root.querySelectorAll<HTMLInputElement>(MIXED)) tell(input);
  if (__DEV__ && first) watchMarks(root);
};

if (typeof document !== 'undefined') adopt(document);
