/**
 * **<vera-range>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The slider is the author's own `<input type="range">`, read where it is and never made, moved or copied, so it stays the
 * control and the form participant: keys, touch, submit, reset, `<fieldset disabled>` and what a screen reader adjusts
 * are the platform's, and it works before the script runs. Its `min`, `max`, `step` and `value` are never written. The
 * element writes marks, which the look keys on, and what CSS cannot know: the fill's two ends and the ticks as private
 * properties, the text of a `data-vera-part="value"`, and `aria-valuetext` when a unit is asked.
 */
import { effect, isServer } from '@verajs/core';
import { adoptOwnSheet, labelName } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { FROM, LOOK, SHEET, TICKS, TO, tickStops } from './range/sheet.js';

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
 * capture, so one that does not bubble is enough. `focusin`, so a screen reader landing on a slider a script moved in
 * silence is not told the `aria-valuetext` of the old value.
 */
const EVENTS = ['input', 'change', 'focusin'];

/** What the element serves now. */
type Served = {
  control: HTMLInputElement | null;
  value: Element | null;
  release: (() => void) | undefined;
  /** `aria-valuetext` is ours to write: a unit is asked, and the author wrote none. */
  speaks: boolean;
  /** The last text's formatter, and the language and unit it was made for. */
  key: string | undefined;
  format: Intl.NumberFormat | undefined;
  timer: number | undefined;
};

/** The matches in the host, in tree order, not inside another custom element (a component written inside is that component's). */
const own = <T extends Element>(host: Element, selector: string): T[] =>
  [...host.querySelectorAll<T>(selector)].filter((found) => {
    let at = found.parentElement;
    while (at !== null && at !== host && !at.localName.includes('-')) at = at.parentElement;
    return at === host;
  });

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

/** The marks the look keys on, from the host's attributes; released, with everything else written, to what the author wrote. */
const marking = (host: Element, served: Served): (() => void) => {
  const { control, value, speaks } = served;
  const releases: (() => void)[] = [];
  const look = host.getAttribute('data-vera-look');
  for (const node of [control, value]) {
    if (node === null) continue;
    releases.push(writes(node, 'data-vera-range', node === control ? (host.getAttribute('scale') ?? '') : ''));
    if (look !== null && !node.hasAttribute('data-vera-look')) releases.push(writes(node, 'data-vera-look', look));
  }
  if (control !== null)
    for (const name of ['variant', 'orientation']) {
      const set = host.getAttribute(name);
      if (set !== null) releases.push(writes(control, `data-vera-${name}`, set));
    }
  return () => {
    for (const release of releases) release();
    if (control === null) return;
    if (speaks) control.removeAttribute('aria-valuetext');
    for (const name of [FROM, TO, TICKS]) control.style.removeProperty(name);
    if (control.style.length === 0) control.removeAttribute('style');
  };
};

/**
 * The language the text is written in: the nearest `lang` around `element`, through shadow hosts (where `closest`
 * stops); `undefined`, the reader's own, when there is none or it is not a language tag.
 */
const languageOf = (element: Element): string | undefined => {
  let at: Element | null = element;
  while (at !== null) {
    const found: Element | null = at.closest('[lang]');
    if (found !== null) {
      try {
        return Intl.getCanonicalLocales(found.getAttribute('lang') ?? '')[0];
      } catch {
        return undefined;
      }
    }
    at = (at.getRootNode() as ShadowRoot).host ?? null;
  }
  return undefined;
};

/** Twelve digits: every step an author writes, and not the far digits where 0.1 is no longer 0.1. */
const DIGITS = { maximumFractionDigits: 12 };

/** The text's formatter. A unit Intl does not know gives a plain number, and development says so (once: the formatter is kept). */
const formatter = (host: Element, language: string | undefined, unit: string): Intl.NumberFormat => {
  if (unit !== '')
    try {
      return new Intl.NumberFormat(language, { ...DIGITS, style: 'unit', unit });
    } catch {
      if (__DEV__) console.warn(diagnostic('range', `<${host.localName}>`, 'range-bad-unit', __DEV__ && PROSE['range-bad-unit'](unit)));
    }
  return new Intl.NumberFormat(language, DIGITS);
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
 */
const writeText = (part: Element, text: string): void => {
  const only = part.firstChild;
  if (only !== null && only.nodeType === 3 && only.nextSibling === null) {
    if ((only as Text).data !== text) (only as Text).data = text;
  } else if (part.textContent !== text) part.textContent = text;
};

/** **The value, read and shown**: the fill's two ends, the value text, and the spoken one, all from one read. */
const show = (host: Element, served: Served): void => {
  const { control, value, speaks } = served;
  if (control === null) return;
  const number = Number(control.value);
  const at = shareOf(control, number);
  const origin = shareOf(control, numberOf(host.getAttribute('origin'), numberOf(control.min, 0)));
  /** At an end, the origin goes past it, so the fill reaches the track's own end and not the center of a thumb standing there. */
  const start = origin <= 0 ? -1 : origin >= 1 ? 2 : origin;
  control.style.setProperty(FROM, String(Math.min(start, at)));
  control.style.setProperty(TO, String(Math.max(start, at)));
  if (value === null && !speaks) return;
  const unit = host.getAttribute('unit') ?? '';
  const language = languageOf(value ?? control);
  const key = `${language ?? ''}|${unit}`;
  if (served.format === undefined || served.key !== key) {
    served.format = formatter(host, language, unit);
    served.key = key;
  }
  const text = served.format.format(number);
  if (value !== null) writeText(value, text);
  if (speaks) control.setAttribute('aria-valuetext', text);
};

/** The ticks: one per option of the input's `<datalist>` that is a number on its scale. The author wrote each, so nothing caps them. */
const ticks = (control: HTMLInputElement): void => {
  const at: number[] = [];
  for (const option of control.list?.options ?? []) {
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
  if (served.control === null) console.warn(diagnostic('range', subject, 'range-no-control', __DEV__ && PROSE['range-no-control']()));
  else if (labelName(served.control) === '') console.warn(diagnostic('range', subject, 'range-no-name', __DEV__ && PROSE['range-no-name']()));
  if (own(host, 'input[type="range"]').length > 1) console.warn(diagnostic('range', subject, 'range-one-input', __DEV__ && PROSE['range-one-input']()));
  if (served.value?.closest(LIVE)) console.warn(diagnostic('range', subject, 'range-live-value', __DEV__ && PROSE['range-live-value']()));
  if (served.value?.closest('label')) console.warn(diagnostic('range', subject, 'range-value-in-label', __DEV__ && PROSE['range-value-in-label']()));
};

/**
 * **The input and its value text, kept true while connected**: one observer of the host (an input or a text a framework
 * swaps is served and the old one is as written; an attribute is followed in the microtask after it is written, before
 * the page can paint), the events, a reset and the page's restore. Returns the release.
 */
const tracking = (host: HTMLElement, served: Served): (() => void) | undefined => {
  const win = host.ownerDocument.defaultView;
  if (win === null) return undefined;
  const refresh = (again: boolean): void => {
    const control = own<HTMLInputElement>(host, 'input[type="range"]')[0] ?? null;
    const value = own(host, '[data-vera-part="value"]')[0] ?? null;
    if (again || control !== served.control || value !== served.value) {
      served.release?.();
      served.control = control;
      served.value = value;
      served.speaks = control !== null && (host.getAttribute('unit') ?? '') !== '' && !control.hasAttribute('aria-valuetext');
      served.release = marking(host, served);
      /** Development: a task later, so a `<vera-field>` around it, which labels the input in its own effect, has run. */
      if (__DEV__) {
        win.clearTimeout(served.timer);
        served.timer = win.setTimeout(() => warn(host, served), 0);
      }
    }
    if (control !== null) ticks(control);
    show(host, served);
  };
  const reread = (): void => show(host, served);
  const onEvent = (event: Event): void => {
    if (event.target === served.control) reread();
  };
  /**
   * A reset writes the values after its event, so the read waits a task. The form is matched at the event, on the root,
   * which hears every form's: the input may join another form while connected.
   */
  const onReset = (event: Event): void => {
    if (served.control !== null && event.target === served.control.form) win.setTimeout(reread, 0);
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
    for (const type of EVENTS) host.removeEventListener(type, onEvent, true);
    root.removeEventListener('reset', onReset);
    win.removeEventListener('pageshow', reread);
    if (__DEV__) win.clearTimeout(served.timer);
    served.release?.();
    served.release = undefined;
    served.control = served.value = null;
  };
};

/** The setup: no render (the children are the author's). One effect, before paint, adopts the look into the host's root and follows the input. */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  const served: Served = { control: null, value: null, release: undefined, speaks: false, key: undefined, format: undefined, timer: undefined };
  effect(
    () => {
      adoptOwnSheet(host, SHEET, LOOK);
      return tracking(host, served);
    },
    { timing: 'layout' },
  );
  return undefined;
};
