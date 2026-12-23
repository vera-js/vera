/**
 * **<vera-range>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The slider is the author's own `<input type="range">`, read where it is and never made, moved or copied, so it stays the
 * control and the form participant: keys, touch, submit, reset, `<fieldset disabled>` and what a screen reader adjusts
 * are the platform's, and it works before the script runs. Its `min`, `max` and `step` are never written. The
 * element writes marks, which the look keys on, and what CSS cannot know: the fill's two ends and the ticks as private
 * properties, the text of a `data-vera-part="value"`, and `aria-valuetext` when a unit is asked.
 *
 * **Two of them are one slider with two thumbs**: the first is the low end, the second the high, each still its own control.
 * The look lays the second over the first and gives each the half of the track nearer its thumb, so every press, drag and
 * touch is the engine's own on the right one. The element does what no attribute can ask of the engine: it keeps the two
 * values in order, the one time it writes a `value`.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, holdsMarkup, labelName, languageOf, ownNodes, tellField } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { CUT, END, FROM, IMPORTANT, LOOK, PAIR, SHEET, TICKS, TO, tickStops } from './range/sheet.js';

/**
 * The tag, handed to core's `define` by `register.ts`. No declared attribute: each would be a reactive prop every
 * element's creation builds, and the one observer that follows the input hears the host's attributes too.
 */
export const options = {
  tag: 'vera-range',
  /** Nothing is rendered: the input, its label, its datalist and its value text are the author's, so light slots never park them. */
  ownsChildren: true,
} as const;

/**
 * **What the observer hears**: the input's own attributes (a new `min`, `max` or `step` corrects the value with no
 * event), a datalist option's `value`, the host's, and `lang` on it or inside it. An input's `value` PROPERTY is not
 * reflected, so a script's `input.value = 40` is in none of these (see `EVENTS`).
 */
const HEARD = ['type', 'value', 'min', 'max', 'step', 'list', 'variant', 'scale', 'unit', 'origin', 'orientation', 'lang', 'data-vera-look'];

/**
 * When the value is read again. `input` and `change` are the user's, or a script's own after it wrote the value; heard in
 * capture on the host, so one that does not bubble is enough, and so a thumb that passed the other is put back before any
 * listener on the input, or one above it that hears it bubble, reads the value. `focusin`, so a screen reader landing on a slider a script moved in
 * silence is not told the `aria-valuetext` of the old value.
 */
const EVENTS = ['input', 'change', 'focusin'];
/** What ends a drag, and a key's press; a touch the browser takes for a scroll ends in a `pointercancel`. */
const LET_GO = ['pointerup', 'pointercancel', 'keyup'];

/** `formatRange` is in every engine the look is for, and in TypeScript's library from ES2023, one above this repo's. */
interface NumberTexts extends Intl.NumberFormat {
  formatRange(start: number, end: number): string;
}

/** What the element serves now. */
type Served = {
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
const writes = (node: Element, name: string, value: string): (() => void) => {
  const before = node.getAttribute(name);
  node.setAttribute(name, value);
  return () => {
    if (node.getAttribute(name) !== value) return;
    if (before === null) node.removeAttribute(name);
    else node.setAttribute(name, before);
  };
};

/** Takes off a slider what is written on it at each read. */
const clear = (control: HTMLInputElement, speaks: boolean): void => {
  if (speaks) control.removeAttribute('aria-valuetext');
  for (const property of [FROM, TO, TICKS, CUT]) control.style.removeProperty(property);
  if (control.style.length === 0) control.removeAttribute('style');
};

/** The marks the look keys on, from the host's attributes; released, with everything else written, to what the author wrote. */
const marking = (host: Element, served: Served): (() => void) => {
  const { control, high, value, speaks, speaksHigh } = served;
  const releases: (() => void)[] = [];
  const look = host.getAttribute('data-vera-look');
  for (const node of [control, high, value]) {
    if (node === null) continue;
    releases.push(writes(node, 'data-vera-range', node === value ? '' : (host.getAttribute('scale') ?? '')));
    if (look !== null && !node.hasAttribute('data-vera-look')) releases.push(writes(node, 'data-vera-look', look));
  }
  if (control !== null)
    for (const name of ['variant', 'orientation']) {
      const set = host.getAttribute(name);
      if (set === null) continue;
      releases.push(writes(control, `data-vera-${name}`, set));
      if (high !== null) releases.push(writes(high, `data-vera-${name}`, set));
    }
  /** One track is ours to draw, so a slider without our look keeps its own, and the two stay one after the other. */
  if (control !== null && high !== null && control.getAttribute('data-vera-look') !== 'none' && high.getAttribute('data-vera-look') !== 'none')
    releases.push(writes(host, PAIR, ''), writes(control, END, 'low'), writes(high, END, 'high'));
  return () => {
    for (const release of releases) release();
    if (control !== null) clear(control, speaks);
    if (high !== null) clear(high, speaksHigh);
  };
};

/** Twelve digits: every step an author writes, and not the far digits where 0.1 is no longer 0.1. */
const DIGITS = { maximumFractionDigits: 12 };

/** The text's formatter. A unit Intl does not know gives a plain number, and development says so (once: the formatter is kept). */
const formatter = (host: Element, language: string | undefined, unit: string): NumberTexts => {
  if (unit !== '')
    try {
      return new Intl.NumberFormat(language, { ...DIGITS, style: 'unit', unit }) as NumberTexts;
    } catch {
      if (__DEV__) console.warn(diagnostic('range', `<${host.localName}>`, 'range-bad-unit', __DEV__ && PROSE['range-bad-unit'](unit)));
    }
  return new Intl.NumberFormat(language, DIGITS) as NumberTexts;
};

/** An attribute as the platform reads a number from it (`min="10px"` is 10); `fallback` when it is none. */
const numberOf = (text: string | null, fallback: number): number => {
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
 * @param moved Which of two thumbs an event says was moved
 */
const show = (host: Element, served: Served, moved?: HTMLInputElement): void => {
  const { control, high, value, speaks, speaksHigh } = served;
  if (control === null) return;
  if (high !== null) /*@__NOINLINE__*/ order(control, high, moved);
  const number = Number(control.value);
  const at = shareOf(control, number);
  if (high === null) {
    const origin = shareOf(control, numberOf(host.getAttribute('origin'), numberOf(control.min, 0)));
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
  const unit = host.getAttribute('unit') ?? '';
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
      console.warn(diagnostic('range', `<${host.localName}>`, 'range-value-markup', __DEV__ && PROSE['range-value-markup']()));
    }
    writeText(value, text);
  }
  if (speaks) control.setAttribute('aria-valuetext', spoken);
  if (speaksHigh && high !== null) high.setAttribute('aria-valuetext', served.format.format(Number(high.value)));
};

/** The ticks: one per option of the `<datalist>` that is a number on the input's scale. The author wrote each, so nothing caps them. */
const ticks = (control: HTMLInputElement, list: HTMLDataListElement | null): void => {
  const at: number[] = [];
  for (const option of list?.options ?? []) {
    const share = shareOf(control, numberOf(option.value, NaN));
    if (share >= 0 && share <= 1) at.push(share);
  }
  if (at.length > 0) control.style.setProperty(TICKS, tickStops(at.sort((a, b) => a - b)));
  else control.style.removeProperty(TICKS);
};

/** The live regions that would speak a value text at every step. An `<output>` is one unless it says `aria-live="off"`. */
const LIVE = '[aria-live]:not([aria-live="off"]),[role="status"],[role="alert"],[role="log"],output:not([aria-live="off"])';

/** Development: the warnings this host calls for. Each code is named literally at its call. */
const warn = (host: Element, served: Served): void => {
  const subject = `<${host.localName}>`;
  const { control, high } = served;
  if (control === null) console.warn(diagnostic('range', subject, 'range-no-control', __DEV__ && PROSE['range-no-control']()));
  else if (labelName(control) === '' || (high !== null && labelName(high) === '')) console.warn(diagnostic('range', subject, 'range-no-name', __DEV__ && PROSE['range-no-name']()));
  if (ownNodes(host, 'input[type="range"]').length > 2) console.warn(diagnostic('range', subject, 'range-third-input', __DEV__ && PROSE['range-third-input']()));
  if (control !== null && high !== null && (numberOf(control.min, 0) !== numberOf(high.min, 0) || numberOf(control.max, 100) !== numberOf(high.max, 100)))
    console.warn(diagnostic('range', subject, 'range-two-scales', __DEV__ && PROSE['range-two-scales']()));
  if (served.value?.closest(LIVE)) console.warn(diagnostic('range', subject, 'range-live-value', __DEV__ && PROSE['range-live-value']()));
  if (served.value?.closest('label')) console.warn(diagnostic('range', subject, 'range-value-in-label', __DEV__ && PROSE['range-value-in-label']()));
};

/**
 * **The input, or the two, and the value text, kept true while connected**: one observer of the host (an input or a text
 * a framework swaps is served and the old one is as written; an attribute is followed in the microtask after it is written, before
 * the page can paint), the events, a reset and the page's restore. Returns the release.
 */
const tracking = (host: HTMLElement, served: Served): (() => void) | undefined => {
  const win = host.ownerDocument.defaultView;
  if (win === null) return undefined;
  const refresh = (again: boolean): void => {
    const controls = ownNodes<HTMLInputElement>(host, 'input[type="range"]');
    const control = controls[0] ?? null;
    const high = controls[1] ?? null;
    const value = ownNodes(host, '[data-vera-part="value"]')[0] ?? null;
    if (again || control !== served.control || high !== served.high || value !== served.value) {
      served.release?.();
      served.control = control;
      served.high = high;
      served.value = value;
      const unit = (host.getAttribute('unit') ?? '') !== '';
      served.speaks = unit && control !== null && !control.hasAttribute('aria-valuetext');
      served.speaksHigh = unit && high !== null && !high.hasAttribute('aria-valuetext');
      served.release = marking(host, served);
      /** Development: a task later, so a `<vera-field>` around it, which labels the input in its own effect, has run. */
      if (__DEV__) {
        win.clearTimeout(served.timer);
        served.timer = win.setTimeout(() => warn(host, served), 0);
      }
    }
    if (control !== null) {
      /** One track, so either's list is the ticks of both, each of which draws its half of the track. */
      const list = control.list ?? high?.list ?? null;
      ticks(control, list);
      if (high !== null) ticks(high, list);
    }
    show(host, served);
  };
  const reread = (): void => show(host, served);
  /** A thumb that was held at the other's value, until its `change` is heard: WebKit fires none once a script has written the value in the drag. */
  let owed: HTMLInputElement | null = null;
  const pay = (): void => {
    /** After the engine's own, which comes with the release. */
    win.setTimeout(() => {
      if (owed !== null) tellField(owed, 'change');
      owed = null;
    }, 0);
  };
  const onEvent = (event: Event): void => {
    const { control, high } = served;
    const at = event.target === control ? control : event.target === high ? high : null;
    if (at === null) return;
    if (event.type === 'change') owed = null;
    const { value } = at;
    /** Focus moves no thumb. */
    show(host, served, event.type === 'focusin' ? undefined : at);
    if (event.type === 'input' && at.value !== value) {
      owed = at;
      for (const type of LET_GO) win.addEventListener(type, pay, { capture: true, once: true });
    }
  };
  /**
   * A reset writes the values after its event, so the read waits a task. The form is matched at the event, on the root,
   * which hears every form's: the input may join another form while connected.
   */
  const onReset = (event: Event): void => {
    const { control, high } = served;
    if (control !== null && (event.target === control.form || event.target === high?.form)) win.setTimeout(reread, 0);
  };
  const root = host.getRootNode();
  const observer = new win.MutationObserver((records) => refresh(records.some((record) => record.type === 'attributes' && record.target === host)));
  refresh(true);
  observer.observe(host, { childList: true, subtree: true, attributeFilter: HEARD });
  for (const type of EVENTS) host.addEventListener(type, onEvent, true);
  root.addEventListener('reset', onReset);
  /** Every `pageshow`, not only one from the back/forward cache: a reload puts form values back after this ran. */
  win.addEventListener('pageshow', reread);
  return () => {
    observer.disconnect();
    owed = null;
    for (const type of EVENTS) host.removeEventListener(type, onEvent, true);
    root.removeEventListener('reset', onReset);
    win.removeEventListener('pageshow', reread);
    if (__DEV__) win.clearTimeout(served.timer);
    served.release?.();
    served.release = undefined;
    served.control = served.high = served.value = null;
  };
};

/** The setup: no render (the children are the author's). One effect, before paint, adopts the look into the host's root and follows the input. */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  const served: Served = { control: null, high: null, value: null, release: undefined, speaks: false, speaksHigh: false, key: undefined, format: undefined, timer: undefined };
  effect(
    () => {
      adoptOwnSheet(host, SHEET, LOOK, IMPORTANT);
      return tracking(host, served);
    },
    { timing: 'layout' },
  );
  return undefined;
};
