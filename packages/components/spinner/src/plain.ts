/**
 * **The `./plain` entry: a spinner on your own `<span data-vera-spinner data-vera-wait="Loading results">`, with no element of ours and no core.** The arc is `spinner.css`
 * alone, which turns before any script. Importing this listens once on the document (its one side effect) and says the words, by `@verajs/hooks/announce`: once, if the
 * spinner is still there past its settle window. `adopt(root)` in a shadow root. A spinner is heard by the start of an animation of nothing beside its turn, so nothing watches the page.
 */
import { want } from '@verajs/hooks/announce';
import { listenIn, tellWait } from '@verajs/components-utils';
import { ANIMATION, WAITS } from './spinner/mark.js';
import { watchMarks } from './spinner/checks.js';

/** On a root: it is listened to, whichever copy of this file did it. On a spinner: its wait. */
const LISTENING = '_$veraSpinnerPlain$';
const WAITING = '_$veraSpinnerWait$';

const tell = (spinner: Element): void => void tellWait(spinner, WAITING, WAITS, want, tell);

const onStart = (event: Event): void => {
  if ((event as AnimationEvent).animationName === ANIMATION) tell(event.target as Element);
};

/** Listens in `root` (a document or a shadow root); asked again, what was added since. `spinner.css` is yours to link in it. */
export const adopt = (root: Document | ShadowRoot): void => {
  const first = listenIn(root, LISTENING, ['animationstart'], onStart);
  /** Sent by a server, or added before this file came: they may be turning already. */
  for (const spinner of root.querySelectorAll(WAITS)) tell(spinner);
  if (__DEV__ && first) watchMarks(root);
};

if (typeof document !== 'undefined') adopt(document);
