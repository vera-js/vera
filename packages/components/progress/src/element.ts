/**
 * **<vera-progress>: its options and its setup.** Never calls `define`: `register.ts` does, so importing the `./element`
 * entry registers nothing.
 *
 * The bar is the author's own `<progress>`, read where it is and never made, moved or copied, so it stays the accessible
 * control (role, value, max and busy are the platform's) and works before the script runs. The element writes marks onto
 * it, which the look keys on, and does three things CSS cannot: a ring's angle, the text of a `data-vera-part="value"`,
 * and one announcement on completion. That is why this is an element and not a look on an attribute: a plain bar needs
 * only CSS, but a ring needs the value as a number in CSS, and typed `attr()` is not in every engine.
 */
import { effect, isServer } from '@verajs/core';
import { announce } from '@verajs/hooks/announce';
import { adoptOwnSheet, borrow, holdsMarkup, labelName, languageOf, ownNodes, writeText } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { RULES, SHEET } from './progress/sheet.js';

/**
 * The tag, handed to core's `define` by `register.ts`. No declared attribute: each would be a reactive prop every
 * element's creation builds, and the one observer that follows the bar hears the host's attributes too.
 */
export const options = {
  tag: 'vera-progress',
  /** Nothing is rendered: the bar, its label and its value text are the author's, so light slots never park them. */
  ownsChildren: true,
} as const;

/**
 * **What the observer hears.** `value` and `max` are reflected by the platform, so a property write
 * (`progress.value = 40`) is an attribute change like any other: one `MutationObserver` hears both and nothing polls.
 * The rest are the host's own, and `lang` on it or inside it.
 */
const HEARD = ['value', 'max', 'buffer', 'variant', 'shape', 'scale', 'unit', 'lang', 'data-vera-look'];

/** What the element serves now. It outlives the effect, which runs again when the host is moved to another window, so a bar said once is not said there again. */
type Served = {
  control: HTMLProgressElement | null;
  value: Element | null;
  release: (() => void) | undefined;
  /** The bar whose completion is followed, whether it was seen incomplete, and whether it has completed since. */
  followed: HTMLProgressElement | null;
  started: boolean;
  completed: boolean;
  /** The last text's formatter, and the language and unit it was made for. */
  key: string | undefined;
  format: Intl.NumberFormat | undefined;
  timer: number | undefined;
};

/** The ring's angle, as a share of a turn: a private property on the bar, which only the ring's rule reads. */
const ANGLE = '--_vera-progress-at';
/** How far the bar has buffered, as a share of it: a private property only the bar's track reads. */
const BUFFER = '--_vera-progress-buffer';

/** The host's `buffer`, in the bar's own units, as a share of its `max`; `null` with none, or while the bar is busy. */
const bufferOf = (host: Element, control: HTMLProgressElement): string | null => {
  const asked = Number(host.getAttribute('buffer') ?? NaN);
  return Number.isFinite(asked) && control.position >= 0 ? String(Math.min(Math.max(asked / control.max, 0), 1)) : null;
};

/** The marks the look keys on, from the host's attributes; released to what the author wrote. */
const marking = (host: Element, control: HTMLProgressElement | null, value: Element | null): (() => void) => {
  const lent = borrow();
  const look = host.getAttribute('data-vera-look');
  for (const node of [control, value]) {
    if (node === null) continue;
    lent.write(node, 'data-vera-progress', node === control ? (host.getAttribute('scale') ?? '') : '');
    if (look !== null && !node.hasAttribute('data-vera-look')) lent.write(node, 'data-vera-look', look);
  }
  if (control !== null)
    for (const name of ['variant', 'shape']) {
      const set = host.getAttribute(name);
      if (set !== null) lent.write(control, `data-vera-${name}`, set);
    }
  return () => {
    lent.giveBack();
    if (control === null || (control.style.getPropertyValue(ANGLE) === '' && control.style.getPropertyValue(BUFFER) === '')) return;
    control.style.removeProperty(ANGLE);
    control.style.removeProperty(BUFFER);
    if (control.style.length === 0) control.removeAttribute('style');
  };
};

/** The text's formatter. A unit Intl does not know gives a plain number, and development says so (once: the formatter is kept). */
const formatter = (host: Element, language: string | undefined, unit: string): Intl.NumberFormat => {
  if (unit === '') return new Intl.NumberFormat(language, { style: 'percent' });
  try {
    return new Intl.NumberFormat(language, { style: 'unit', unit });
  } catch {
    if (__DEV__) console.warn(diagnostic('progress', `<${host.localName}>`, 'progress-bad-unit', __DEV__ && PROSE['progress-bad-unit'](unit)));
    return new Intl.NumberFormat(language);
  }
};

/**
 * A whole percent, rounded DOWN: 99.7% is not "100%" while work remains. The added billionth keeps 0.29, which is
 * 28.999… once multiplied, at 29.
 */
const wholePercent = (position: number): number => Math.floor(position * 100 + 1e-9) / 100;

/**
 * **The author's value text, in step.** Empty while indeterminate. The language is resolved when there is a text to
 * write, so one changed above the host is followed at the next value; the text is written only when it differs.
 */
const write = (host: Element, served: Served, control: HTMLProgressElement): void => {
  const part = served.value;
  if (part === null) return;
  let text = '';
  if (control.position >= 0) {
    const unit = host.getAttribute('unit') ?? '';
    const language = languageOf(part);
    const key = `${language ?? ''}|${unit}`;
    if (served.format === undefined || served.key !== key) {
      served.format = formatter(host, language, unit);
      served.key = key;
    }
    text = served.format.format(unit === '' ? wholePercent(control.position) : control.value);
  }
  writeText(part, text);
};

/**
 * **Completion, said at most once per bar, and only when `done-label` asks.** Only a bar seen incomplete can complete,
 * so one served full says nothing; one that completes, falls back and completes again says nothing more.
 */
const follow = (host: Element, served: Served, control: HTMLProgressElement): void => {
  if (served.followed !== control) {
    served.followed = control;
    served.started = served.completed = false;
  }
  if (control.position < 1) served.started = true;
  else if (served.started && !served.completed) {
    served.completed = true;
    const label = (host.getAttribute('done-label') ?? '').trim();
    if (label !== '') announce(host, label);
  }
};

/** The live regions that would speak a value text at every change. */
const LIVE = '[aria-live]:not([aria-live="off"]),[role="status"],[role="alert"],[role="log"],output:not([aria-live="off"])';

/** Development: the warnings this host calls for. Each code is named literally at its call. */
const warn = (host: Element, served: Served): void => {
  const subject = `<${host.localName}>`;
  if (served.control === null) console.warn(diagnostic('progress', subject, 'progress-no-control', __DEV__ && PROSE['progress-no-control']()));
  else if (labelName(served.control) === '') console.warn(diagnostic('progress', subject, 'progress-no-name', __DEV__ && PROSE['progress-no-name']()));
  if (served.value?.closest(LIVE)) console.warn(diagnostic('progress', subject, 'progress-live-value', __DEV__ && PROSE['progress-live-value']()));
  if (served.value !== null && holdsMarkup(served.value)) console.warn(diagnostic('progress', subject, 'progress-value-markup', __DEV__ && PROSE['progress-value-markup']()));
};

/**
 * **The bar and its value text, kept true while connected**, by one observer of the host: a bar or a text a framework
 * swaps is served and the old one is as written, and a value, a max or a host attribute is followed in the microtask
 * after it is written, before the page can paint. Returns the release, which first reads what was still queued, so a
 * bar completed and removed in one task is still heard.
 */
const tracking = (host: HTMLElement, served: Served): (() => void) | undefined => {
  const win = host.ownerDocument.defaultView;
  if (win === null) return undefined;
  const refresh = (again: boolean): void => {
    const control = ownNodes<HTMLProgressElement>(host, 'progress')[0] ?? null;
    const value = ownNodes(host, '[data-vera-part="value"]')[0] ?? null;
    if (again || control !== served.control || value !== served.value) {
      served.release?.();
      served.control = control;
      served.value = value;
      served.release = marking(host, control, value);
      /** Development: a task later, so a `<vera-field>` around it, which labels the bar in its own effect, has run. */
      if (__DEV__) {
        win.clearTimeout(served.timer);
        served.timer = win.setTimeout(() => warn(host, served), 0);
      }
    }
    if (control === null) return;
    /** Only where it differs: a value written many times a second need not restyle the ring each time. */
    const at = String(Math.max(control.position, 0));
    if (host.getAttribute('shape') === 'circle' && control.style.getPropertyValue(ANGLE) !== at) control.style.setProperty(ANGLE, at);
    const buffered = bufferOf(host, control);
    if (buffered === null) {
      if (control.style.getPropertyValue(BUFFER) !== '') control.style.removeProperty(BUFFER);
    } else if (control.style.getPropertyValue(BUFFER) !== buffered) control.style.setProperty(BUFFER, buffered);
    write(host, served, control);
    follow(host, served, control);
  };
  const observer = new win.MutationObserver((records) => refresh(records.some((record) => record.type === 'attributes' && record.target === host)));
  refresh(true);
  observer.observe(host, { childList: true, subtree: true, attributeFilter: HEARD });
  return () => {
    if (observer.takeRecords().length > 0) refresh(false);
    observer.disconnect();
    if (__DEV__) win.clearTimeout(served.timer);
    served.release?.();
    served.release = undefined;
    served.control = served.value = null;
  };
};

/** The setup: no render (the children are the author's). One effect, before paint, adopts the look into the host's root and follows the bar. */
export const setup = (host: HTMLElement) => {
  if (isServer()) return undefined;
  const served: Served = {
    control: null,
    value: null,
    release: undefined,
    followed: null,
    started: false,
    completed: false,
    key: undefined,
    format: undefined,
    timer: undefined,
  };
  effect(
    () => {
      adoptOwnSheet(host, SHEET, RULES);
      return tracking(host, served);
    },
    { timing: 'layout' },
  );
  return undefined;
};
