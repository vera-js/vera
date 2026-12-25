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
import { adoptOwnSheet, ownNodes, plainStart } from '@verajs/components-utils';
import { quoted, warnOnce } from '@verajs/shared-utils';
import { PROSE } from './diagnostics.js';
import { warn } from './range/checks.js';
import { END, PAIR } from './range/mark.js';
import { IMPORTANT, LOOK, SHEET } from './range/sheet.js';
import { clear, EVENTS, mover, none, show, ticks, writes } from './range/value.js';
import type { Served } from './types.js';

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

/** What the host's attributes are on the input, or on the box around two: the unit is the box's. */
const MARKS = [['variant', 'data-vera-variant'], ['orientation', 'data-vera-orientation'], ['origin', 'data-vera-origin'], ['unit', 'data-vera-unit'], ['data-vera-look', 'data-vera-look']] as const;

/** Development: the warnings this host calls for, and once for a page that the tag goes. */
const look = (host: Element, served: Served): void => {
  warn(host, served);
  const { control } = served;
  const scale = host.getAttribute('scale');
  if (control !== null) warnOnce('range', `<${host.localName}>`, 'range-tag-goes', __DEV__ && PROSE['range-tag-goes'](plainStart(host, control, `data-vera-range${scale ? `=${quoted(scale)}` : ''}`, MARKS)));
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
        served.timer = win.setTimeout(() => look(host, served), 0);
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
  const { onEvent, stop } = mover(win, (target) => (target !== null && (target === served.control || target === served.high) ? [host, served] : undefined));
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
    stop();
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
  const served = none();
  effect(
    () => {
      adoptOwnSheet(host, SHEET, LOOK, IMPORTANT);
      return tracking(host, served);
    },
    { timing: 'layout' },
  );
  return undefined;
};
