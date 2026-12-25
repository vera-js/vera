/**
 * **The `./plain-stepper` entry: a stepper of the page's own in a box with `data-vera-input-box`, beside its `<input type="number" data-vera-input>`.** The page writes the holder and its
 * two halves; `input.css` draws them in place of the browser's spinner. A press steps, held it repeats, and with Shift a step is ten, by an arrow key too. Nothing listens to one until a
 * pointer is over it or its input is focused. Importing this listens (its one side effect); `adopt(root)` in a shadow root.
 */
import { listenIn } from '@verajs/components-utils';
import { BOX, INPUT } from './input/mark.js';
import { serveSteps } from './stepper/steps.js';

const STEPPER = '[data-vera-part="stepper"]';
/** On a holder, by whichever copy of this file served it: the input it steps, and the end of that. */
interface Holder extends Element { _$veraInputSteps$?: readonly [HTMLInputElement, () => void] | undefined }

/** Heard in capture, so a holder is served before the press is at it, and let go where its input was swapped or has lost its mark. */
const onEvent = (event: Event): void => {
  const box = (event.target as Element).closest?.(BOX);
  const holder = box?.querySelector<Holder>(`:scope > ${STEPPER}`);
  if (!box || !holder || holder.closest('vera-input') !== null) return;
  const input = box.querySelector<HTMLInputElement>(`:scope > ${INPUT}[type="number"]`);
  if (holder._$veraInputSteps$?.[0] === input) return;
  holder._$veraInputSteps$?.[1]();
  holder._$veraInputSteps$ = input === null ? undefined : [input, serveSteps(input, holder)];
};

/** Serves `root` (a document or a shadow root), once. */
export const adopt = (root: Document | ShadowRoot): void => void listenIn(root, '_$veraInputStepper$', ['focusin', 'pointerover', 'pointerdown'], onEvent);

if (typeof document !== 'undefined') adopt(document);
