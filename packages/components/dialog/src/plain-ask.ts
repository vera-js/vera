/**
 * **The `./plain-ask` entry: `./plain`, with `data-vera-dismiss="ask"` too**, in place of it: each try to leave the dialog fires one `cancel` that the page may cancel, the
 * second in a row too. The platform's own may be canceled once for each press on the page.
 */
import { listenIn } from '@verajs/components-utils';
import { hear } from './dialog/hear.js';
import { ASKS, PLAIN } from './dialog/plain-names.js';
import { adopt as adoptPlain } from './plain.js';

/** On a root: it is listened to. On an open dialog: what ends when it closes. */
const LISTENING = '_$veraDialogPlainAsk$';
interface Asked extends HTMLDialogElement { [LISTENING]?: () => void }

const onState = (event: Event): void => {
  const dialog = event.target as Asked;
  /** A `close` that comes once it is open again is stale. */
  if (!dialog.matches?.(PLAIN) || (event.type === 'close' && dialog.open)) return;
  dialog[LISTENING]?.();
  /** Armed at `toggle`, a task after it opened: its last watcher made is asked first, and the platform's own does nothing under `closedby="none"`. */
  dialog[LISTENING] = dialog.matches(`${ASKS}:modal`) ? hear(dialog) : undefined;
};

/** Listens in `root` (a document or a shadow root); asked again, what was added since. */
export const adopt = (root: Document | ShadowRoot): void => {
  if (typeof HTMLDialogElement === 'undefined') return;
  listenIn(root, LISTENING, ['toggle', 'close'], onState);
  adoptPlain(root);
};

if (typeof document !== 'undefined') adopt(document);
