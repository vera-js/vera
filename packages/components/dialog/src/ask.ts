/**
 * **`dismiss="ask"`: each try to leave the dialog fires one `cancel` that the page may cancel**, the second in a row too. The platform's own
 * `cancel` may be canceled once for each press on the page, and the next Escape closes the dialog unasked. In the `./ask` entry alone.
 */
import { effect } from '@verajs/core';
import { hear } from './dialog/hear.js';
import { setup } from './element.js';

const STATE = ['toggle', 'close'];

/**
 * The dialog's setup, and beside it the hearing of its opening and closing, on the host as the events go down to its `<dialog>`. The plain element knows
 * nothing of it. Armed at `toggle`, a task after the dialog opened: its last watcher made is asked first, and the platform's own does nothing under `closedby="none"`.
 */
export const setupAsking = (host: Parameters<typeof setup>[0]): void => {
  /** Kept a call: pasted in, it would be a new function for every dialog created. */
  /*@__NOINLINE__*/ setup(host);
  effect(() => {
    let stop: (() => void) | undefined;
    const letGo = (): void => {
      stop?.();
      stop = undefined;
    };
    const onState = (event: Event): void => {
      const dialog = event.target as HTMLDialogElement;
      if (dialog.parentElement !== host || dialog.localName !== 'dialog') return;
      /** A `close` that comes once it is open again is stale. */
      if (event.type === 'close' && dialog.open) return;
      letGo();
      if (host.getAttribute('dismiss') === 'ask' && dialog.matches(':modal')) stop = hear(dialog);
    };
    for (const type of STATE) host.addEventListener(type, onState, true);
    return () => {
      for (const type of STATE) host.removeEventListener(type, onState, true);
      letGo();
    };
  });
};
