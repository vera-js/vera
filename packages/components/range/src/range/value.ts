/** **What a slider shows of its value, and two thumbs kept in order**, for the tag and for inputs of the page's own. */
import { holdsMarkup, languageOf, tellField } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';
import { CUT, FROM, TICKS, TO, tickStops } from './mark.js';

/**
 * When the value is read again. `input` and `change` are the user's, or a script's own after it wrote the value; heard in
 * capture on the host or its root, so one that does not bubble is enough, and so a thumb that passed the other is put back before any
 * listener on the input, or one above it that hears it bubble, reads the value. `focusin`, so a screen reader landing on a slider a script moved in
 * silence is not told the `aria-valuetext` of the old value.
 */
export const EVENTS = ['input', 'change', 'focusin'];
/** What ends a drag, and a key's press; a touch the browser takes for a scroll ends in a `pointercancel`. */
const LET_GO = ['pointerup', 'pointercancel', 'keyup'];

/** `formatRange` is in every engine the look is for, and in TypeScript's library from ES2023, one above this repo's. */
interface NumberTexts extends Intl.NumberFormat {
  formatRange(start: number, end: number): string;
}

/** What the element serves now. */
export type Served = {
  /** What its options begin with: nothing on the tag, `data-vera-` on the page's own. */
  prefix: string;
  /** The slider; of two, the low end. */
  control: HTMLInputElement | null;
  /** The high end, where the author wrote a second. */
  high: HTMLInputElement | null;
  value: Element | null;
  release: (() => void) | undefined;
  /** `aria-valuetext` is ours to write: a unit is asked, and the author wrote none. */
  speaks: boolean;
  /** The same for the high end's. */
  speaksHigh: boolean;
  /** The last text's formatter, and the language and unit it was made for. */
  key: string | undefined;
  format: NumberTexts | undefined;
  timer: number | undefined;
  /** Development: `range-value-markup` was said for this host. Never set in production. */
  saidMarkup?: boolean;
};

/** An attribute written onto an author's node for as long as it is served, then put back to what it was, where it is still ours. */
export const writes = (node: Element, name: string, value: string): (() => void) => {
  const before = node.getAttribute(name);
  node.setAttribute(name, value);
  return () => {
    if (node.getAttribute(name) !== value) return;
    if (before === null) node.removeAttribute(name);
    else node.setAttribute(name, before);
  };
};

/** Takes off a slider what is written on it at each read. */
export const clear = (control: HTMLInputElement, speaks: boolean): void => {
  if (speaks) control.removeAttribute('aria-valuetext');
  for (const property of [FROM, TO, TICKS, CUT]) control.style.removeProperty(property);
  if (control.style.length === 0) control.removeAttribute('style');
};

/** Twelve digits: every step an author writes, and not the far digits where 0.1 is no longer 0.1. */
const DIGITS = { maximumFractionDigits: 12 };

/** Development: what is said to be wrong. */
export const subjectOf = (host: Element): string => (host.localName.includes('-') ? `<${host.localName}>` : '[data-vera-range]');

/** The text's formatter. A unit Intl does not know gives a plain number, and development says so (once: the formatter is kept). */
const formatter = (host: Element, language: string | undefined, unit: string): NumberTexts => {
  if (unit !== '')
    try {
      return new Intl.NumberFormat(language, { ...DIGITS, style: 'unit', unit }) as NumberTexts;
    } catch {
      if (__DEV__) console.warn(diagnostic('range', subjectOf(host), 'range-bad-unit', __DEV__ && PROSE['range-bad-unit'](unit)));
    }
  return new Intl.NumberFormat(language, DIGITS) as NumberTexts;
};

/** An attribute as the platform reads a number from it (`min="10px"` is 10); `fallback` when it is none. */
export const numberOf = (text: string | null, fallback: number): number => {
  const number = parseFloat(text ?? '');
  return Number.isFinite(number) ? number : fallback;
};

/** Where `number` is on the input's scale, 0 to 1. An empty or inverted scale holds one value, at its start. */
const shareOf = (control: HTMLInputElement, number: number): number => {
  const min = numberOf(control.min, 0);
  const max = numberOf(control.max, 100);
  return max > min ? (number - min) / (max - min) : 0;
};

/**
 * The value text, written into the text node that is there: the observer hears a child that comes or goes, and not a text
 * node's own data, so a value that changes many times a second does not bring a second pass each time.
 *
 * Elements in the part are replaced, where components-utils' `writeText` leaves them: a page translator wraps a text in
 * elements too, and a slider's text left as it was would go on showing an old value.
 */
const writeText = (part: Element, text: string): void => {
  const only = part.firstChild;
  if (only !== null && only.nodeType === 3 && only.nextSibling === null) {
    if ((only as Text).data !== text) (only as Text).data = text;
  } else if (part.textContent !== text) part.textContent = text;
};

/** The fill's two ends, on a slider. */
const fill = (control: HTMLInputElement, from: number, to: number): void => {
  control.style.setProperty(FROM, String(from));
  control.style.setProperty(TO, String(to));
};

const crossed = (low: HTMLInputElement, high: HTMLInputElement): boolean => Number(low.value) > Number(high.value);

/**
 * **The two values, kept in order.** A thumb that was moved past the other stops at the other's value. Where nothing says
 * which one moved (the page was served that way, a reset, a new limit), the two values trade places, so none is lost.
 */
const order = (low: HTMLInputElement, high: HTMLInputElement, moved?: HTMLInputElement): void => {
  if (!crossed(low, high)) return;
  if (moved === undefined) {
    const { value } = low;
    low.value = high.value;
    high.value = value;
  } else moved.value = (moved === low ? high : low).value;
  /** The engine rounds what is written to the input's own steps, which may be past the other again: then the step before. */
  const last = moved ?? high;
  if (last.step.toLowerCase() === 'any' || !crossed(low, high)) return;
  if (last === low) low.stepDown();
  else high.stepUp();
};

/**
 * **The value, read and shown**: the fill's two ends, the value text, and the spoken one, all from one read.
 *
 * @param host What has the options: the tag, the page's own input, or its box around two
 * @param moved Which of two thumbs an event says was moved
 */
export const show = (host: Element, served: Served, moved?: HTMLInputElement): void => {
  const { control, high, value, speaks, speaksHigh, prefix } = served;
  if (control === null) return;
  if (high !== null) /*@__NOINLINE__*/ order(control, high, moved);
  const number = Number(control.value);
  const at = shareOf(control, number);
  if (high === null) {
    const origin = shareOf(control, numberOf(host.getAttribute(`${prefix}origin`), numberOf(control.min, 0)));
    /** At an end, the origin goes past it, so the fill reaches the track's own end and not the center of a thumb standing there. */
    const start = origin <= 0 ? -1 : origin >= 1 ? 2 : origin;
    fill(control, Math.min(start, at), Math.max(start, at));
  } else {
    const end = shareOf(high, Number(high.value));
    fill(control, at, end);
    fill(high, at, end);
    /** Both at one end: the one that can still move has the whole track, or a press on the wrong half of the thumb would do nothing. */
    const cut = String(at !== end ? (at + end) / 2 : at <= 0 ? -1 : at >= 1 ? 2 : at);
    control.style.setProperty(CUT, cut);
    high.style.setProperty(CUT, cut);
  }
  if (value === null && !speaks && !speaksHigh) return;
  const unit = host.getAttribute(`${prefix}unit`) ?? '';
  const language = languageOf(value ?? control);
  const key = `${language ?? ''}|${unit}`;
  if (served.format === undefined || served.key !== key) {
    served.format = formatter(host, language, unit);
    served.key = key;
  }
  const spoken = served.format.format(number);
  /** Both ends in the language's own way of writing a range. Of two equal numbers that way is "about 5", so those are the one number. */
  const text = high === null || Number(high.value) === number ? spoken : served.format.formatRange(number, Number(high.value));
  if (value !== null) {
    /** Development: said here, before the write that removes them, and once a host: a page translator wraps the text again after each write. */
    if (__DEV__ && !served.saidMarkup && holdsMarkup(value) && value.textContent !== text) {
      served.saidMarkup = true;
      console.warn(diagnostic('range', subjectOf(host), 'range-value-markup', __DEV__ && PROSE['range-value-markup']()));
    }
    writeText(value, text);
  }
  if (speaks) control.setAttribute('aria-valuetext', spoken);
  if (speaksHigh && high !== null) high.setAttribute('aria-valuetext', served.format.format(Number(high.value)));
};

/** The ticks: one per option of the `<datalist>` that is a number on the input's scale. The author wrote each, so nothing caps them. */
export const ticks = (control: HTMLInputElement, list: HTMLDataListElement | null): void => {
  const at: number[] = [];
  for (const option of list?.options ?? []) {
    const share = shareOf(control, numberOf(option.value, NaN));
    if (share >= 0 && share <= 1) at.push(share);
  }
  if (at.length > 0) control.style.setProperty(TICKS, tickStops(at.sort((a, b) => a - b)));
  else control.style.removeProperty(TICKS);
};

/** A fresh one: nothing served yet. */
export const none = (prefix = ''): Served => ({ prefix, control: null, high: null, value: null, release: undefined, speaks: false, speaksHigh: false, key: undefined, format: undefined, timer: undefined });

/**
 * **What hears a slider being moved.** `find` gives what serves the input an event is on.
 *
 * A thumb that was held at the other's value is owed a `change`: WebKit fires none once a script has written the value in the drag.
 */
export const mover = (win: Window, find: (target: EventTarget | null) => readonly [Element, Served] | undefined): { onEvent: (event: Event) => void; stop: () => void } => {
  let owed: HTMLInputElement | null = null;
  const pay = (): void => {
    /** After the engine's own, which comes with the release. */
    win.setTimeout(() => {
      if (owed !== null) tellField(owed, 'change');
      owed = null;
    }, 0);
  };
  return {
    onEvent: (event) => {
      const found = find(event.target);
      if (found === undefined) return;
      const [host, served] = found;
      const at = event.target as HTMLInputElement;
      if (event.type === 'change') owed = null;
      const { value } = at;
      /** Focus moves no thumb. */
      show(host, served, event.type === 'focusin' ? undefined : at);
      if (event.type === 'input' && at.value !== value) {
        owed = at;
        for (const type of LET_GO) win.addEventListener(type, pay, { capture: true, once: true });
      }
    },
    stop: () => {
      owed = null;
    },
  };
};
