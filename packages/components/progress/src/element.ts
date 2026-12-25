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
import { adoptOwnSheet, borrow, holdsMarkup, labelName, ownNodes, plainStart } from '@verajs/components-utils';
import { diagnostic, warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { RULES, SHEET } from './progress/sheet.js';
import { ANGLE, BUFFER, draw, follow, LIVE, seenNone, write } from './progress/value.js';
import type { Seen } from './types.js';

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
  /** The bar that is followed, and what was seen of it. */
  followed: HTMLProgressElement | null;
  seen: Seen;
  timer: number | undefined;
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

/** What the host's attributes are on the bar itself. */
const MARKS = [['variant', 'data-vera-variant'], ['shape', 'data-vera-shape'], ['buffer', 'data-vera-buffer'], ['unit', 'data-vera-unit'], ['done-label', 'data-vera-done'], ['data-vera-look', 'data-vera-look']] as const;

/** Development: the warnings this host calls for. Each code is named literally at its call. */
const warn = (host: Element, served: Served): void => {
  const subject = `<${host.localName}>`;
  if (served.control === null) console.warn(diagnostic('progress', subject, 'progress-no-control', __DEV__ && PROSE['progress-no-control']()));
  else if (labelName(served.control) === '') console.warn(diagnostic('progress', subject, 'progress-no-name', __DEV__ && PROSE['progress-no-name']()));
  /** Once for a page. */
  if (served.control !== null) warnOnce('progress', subject, 'progress-tag-goes', __DEV__ && PROSE['progress-tag-goes'](plainStart(host, served.control, `data-vera-progress${host.hasAttribute('scale') ? `="${host.getAttribute('scale')}"` : ''}`, MARKS), served.value === null ? '' : ', with data-vera-value-in="the id of your value text"'));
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
    draw(control, host.getAttribute('shape') === 'circle', host.getAttribute('buffer'));
    if (served.followed !== control) {
      served.followed = control;
      served.seen.started = served.seen.completed = false;
    }
    if (value !== null) write(`<${host.localName}>`, served.seen, control, value, host.getAttribute('unit') ?? '');
    follow(host, served.seen, control, host.getAttribute('done-label'));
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
    seen: seenNone(),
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
