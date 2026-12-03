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
import { announce } from '@vera-hooks/announce';
import { adoptOwnSheet, labelName } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { LOOK, SHEET } from './progress/sheet.js';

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
const HEARD = ['value', 'max', 'variant', 'shape', 'scale', 'unit', 'lang', 'data-vera-look'];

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

/** The first match in the host, in tree order, not inside another custom element (a component written inside is that component's). */
const own = <T extends Element>(host: Element, selector: string): T | null => {
  for (const found of host.querySelectorAll<T>(selector)) {
    let at = found.parentElement;
    while (at !== null && at !== host && !at.localName.includes('-')) at = at.parentElement;
    if (at === host) return found;
  }
  return null;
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

/** The ring's angle, as a share of a turn: a private property on the bar, which only the ring's rule reads. */
const ANGLE = '--_vera-progress-at';

/** The marks the look keys on, from the host's attributes; released to what the author wrote. */
const marking = (host: Element, control: HTMLProgressElement | null, value: Element | null): (() => void) => {
  const releases: (() => void)[] = [];
  const look = host.getAttribute('data-vera-look');
  for (const node of [control, value]) {
    if (node === null) continue;
    releases.push(writes(node, 'data-vera-progress', node === control ? (host.getAttribute('scale') ?? '') : ''));
    if (look !== null && !node.hasAttribute('data-vera-look')) releases.push(writes(node, 'data-vera-look', look));
  }
  if (control !== null)
    for (const name of ['variant', 'shape']) {
      const set = host.getAttribute(name);
      if (set !== null) releases.push(writes(control, `data-vera-${name}`, set));
    }
  return () => {
    for (const release of releases) release();
    if (control === null || control.style.getPropertyValue(ANGLE) === '') return;
    control.style.removeProperty(ANGLE);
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
 * The value text, written into the text node that is there: the observer hears a child that comes or goes, and not a text
 * node's own data, so a value that changes many times a second does not bring a second pass each time.
 */
const writeText = (part: Element, text: string): void => {
  const only = part.firstChild;
  if (only !== null && only.nodeType === 3 && only.nextSibling === null) {
    if ((only as Text).data !== text) (only as Text).data = text;
  } else if (part.textContent !== text) part.textContent = text;
};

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
    const control = own<HTMLProgressElement>(host, 'progress');
    const value = own(host, '[data-vera-part="value"]');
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
    if (host.getAttribute('shape') === 'circle') control.style.setProperty(ANGLE, String(Math.max(control.position, 0)));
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
      adoptOwnSheet(host, SHEET, LOOK);
      return tracking(host, served);
    },
    { timing: 'layout' },
  );
  return undefined;
};
