/** **The stepper's behavior**: the parts, their presses and the steps they make. */
import { adoptOwnSheet } from '@verajs/components-utils';
import { place } from '../input/place.js';
import { LOOK, SHEET } from './sheet.js';

/** The repeat while a step part is held, as a native spinner does: a first pause, then a steady rate (ms). */
const HOLD_FIRST = 400;
const HOLD_EVERY = 60;

/** Disabled, a disabled fieldset's included (the input's own `disabled` is false there), or read-only. */
const off = (input: HTMLInputElement): boolean => input.readOnly || input.matches(':disabled');

/** `step="any"`, in any case, as HTML reads it. */
const isAny = (input: HTMLInputElement): boolean => input.step.toLowerCase() === 'any';

/** What the held keys make of one step: Shift is ten. Alt is a tenth, and only under `step="any"`, where no value is off the step. */
const sizeOf = (event: MouseEvent | KeyboardEvent, input: HTMLInputElement): number =>
  event.shiftKey ? 10 : event.altKey && isAny(input) ? 0.1 : 1;

/**
 * `size` steps of a number input by `direction` (1 or -1): the platform's own `stepUp`/`stepDown` (they clamp to min and
 * max and keep to the step's base), then an `input` event, which they do not fire, only when the value moved (at max,
 * a step up is nothing, as the native spinner's is). `step="any"` makes them throw, so there a step is 1, as the
 * native spinner's is. Returns whether the value moved.
 */
const step = (input: HTMLInputElement, direction: 1 | -1, size: number): boolean => {
  const was = input.value;
  if (isAny(input)) {
    const at = Number.isNaN(input.valueAsNumber) ? 0 : input.valueAsNumber;
    const max = parseFloat(input.max);
    const min = parseFloat(input.min);
    /** Rounded: 0.1 + 0.2 is 0.30000000000000004. */
    const to = Number((at + direction * size).toPrecision(15));
    input.valueAsNumber = to > max ? max : to < min ? min : to;
  } else if (direction === 1) input.stepUp(size);
  else input.stepDown(size);
  if (input.value === was) return false;
  input.dispatchEvent(new (input.ownerDocument.defaultView ?? globalThis).Event('input', { bubbles: true }));
  return true;
};

/** The events that end a press on the stepper. */
const PRESS_ENDS = ['pointerup', 'pointercancel', 'lostpointercapture'];

/** A stepper span: its part name and the mark every part this element writes carries. */
const ourSpan = (doc: Document, name: string): HTMLSpanElement => {
  const span = doc.createElement('span');
  span.setAttribute('data-vera-part', name);
  span.setAttribute('data-vera-input', '');
  return span;
};

/**
 * **The stepper, on a number input**: under the look the engine's own spin buttons are hidden (they drew a box inside
 * the box), and two parts beside the input, `step-down` and `step-up`, step it. They are a pointer's way only: the input
 * is a spinbutton the keyboard already steps (ArrowUp, ArrowDown), so the parts are `aria-hidden` spans, out of the tab
 * order and never focused (a press keeps focus in the input). A press steps once and, held, repeats after a pause, as
 * the native spinner does; `change` fires once, when the press ends (the native spinner fires `input` per step and
 * `change` on release). The repeat stops on release, cancel, lost capture or the input's blur, at a limit, and where the
 * page disables the input or makes it read-only mid-hold. A disabled or read-only input steps nothing. With Shift a step
 * is ten, by a press or by the arrow keys. A value at `max` or `min` marks that part `data-limit`, read at the
 * start, at each `input` and when the pointer comes to the parts. Side by side, each a 1.5em square: 24px on a 16px page, the WCAG 2.5.8 target, inside the box's
 * height. The listeners are the stepper's own, one set for both halves, the half read from the press's target. Returns
 * the release.
 */
const parts = (input: HTMLInputElement): (() => void) => {
  const doc = input.ownerDocument;
  const win = doc.defaultView;
  const holder = ourSpan(doc, 'stepper');
  holder.setAttribute('aria-hidden', 'true');
  const down = ourSpan(doc, 'step-down');
  const up = ourSpan(doc, 'step-up');
  holder.append(down, up);
  /**
   * `min` and `max` as numbers; an absent one is NaN, which no value reaches. At the limit, not at the last step: with steps
   * that miss `max` (0 to 10 by 3, at 9) the part is unmarked and a press does nothing, as the native spinner's does.
   */
  const mark = (): void => {
    const at = input.valueAsNumber;
    up.toggleAttribute('data-limit', at >= parseFloat(input.max));
    down.toggleAttribute('data-limit', at <= parseFloat(input.min));
  };
  let timer = 0;
  let stepped = false;
  /** The pointer whose press this is: another one's is nothing until it ends. */
  let held: number | null = null;
  const stop = (): void => {
    win?.clearTimeout(timer);
    timer = 0;
    held = null;
    if (!stepped) return;
    stepped = false;
    input.dispatchEvent(new (input.ownerDocument.defaultView ?? globalThis).Event('change', { bubbles: true }));
  };
  const onEnd = (event: Event): void => {
    if ((event as PointerEvent).pointerId === held) stop();
  };
  const onDown = (event: PointerEvent): void => {
    event.preventDefault();
    if (held !== null) return;
    const direction = event.target === up ? 1 : event.target === down ? -1 : 0;
    if (direction === 0 || off(input) || event.button !== 0) return;
    (event.target as Element).setPointerCapture?.(event.pointerId);
    const size = sizeOf(event, input);
    held = event.pointerId;
    stepped = step(input, direction, size);
    /** The page hears each step, and may have ended the press there: focus moved, or the element taken out. */
    if (held === null) return stop();
    const again = (): void => {
      const had = stepped;
      /** Off since, or at a limit: the hold is over, and its `change` is now. */
      if (off(input) || !step(input, direction, size)) return stop();
      /** Ended by the page inside this step: where an earlier one had counted, `change` is already sent, with this value. */
      stepped = held !== null || !had;
      if (held === null) return stop();
      timer = win?.setTimeout(again, HOLD_EVERY) ?? 0;
    };
    timer = win?.setTimeout(again, HOLD_FIRST) ?? 0;
  };
  /** The arrow keys step by one natively; with Shift they are ours. A key the page prevented is left alone. */
  const onKeyDown = (event: KeyboardEvent): void => {
    const direction = event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 : 0;
    if (direction === 0 || event.defaultPrevented || event.ctrlKey || event.metaKey || off(input)) return;
    const size = sizeOf(event, input);
    if (size === 1) return;
    event.preventDefault();
    if (step(input, direction, size)) input.dispatchEvent(new (input.ownerDocument.defaultView ?? globalThis).Event('change', { bubbles: true }));
  };
  mark();
  place(input, holder);
  input.addEventListener('input', mark);
  input.addEventListener('keydown', onKeyDown);
  holder.addEventListener('pointerover', mark);
  holder.addEventListener('pointerdown', onDown);
  for (const end of PRESS_ENDS) holder.addEventListener(end, onEnd);
  input.addEventListener('blur', stop);
  return () => {
    stop();
    input.removeEventListener('input', mark);
    input.removeEventListener('keydown', onKeyDown);
    holder.removeEventListener('pointerover', mark);
    holder.removeEventListener('pointerdown', onDown);
    for (const end of PRESS_ENDS) holder.removeEventListener(end, onEnd);
    input.removeEventListener('blur', stop);
    holder.remove();
  };
};

/**
 * The stepper on `input`, its rules adopted into the root `host` renders in, and `host` marked while it serves: the
 * engine spinner is hidden only in a marked box, so an input served before `wire([stepper])` keeps its native one.
 * Returns the release.
 */
export const stepping = (input: HTMLInputElement, host: HTMLElement): (() => void) => {
  adoptOwnSheet(host, SHEET, LOOK);
  host.setAttribute('data-vera-input-stepper', '');
  const release = parts(input);
  return () => {
    release();
    host.removeAttribute('data-vera-input-stepper');
  };
};
