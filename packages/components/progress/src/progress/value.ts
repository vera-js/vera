/** **What a `<progress>` needs a script for**, for the element and for the plain form alike: a ring's angle, a buffer's share, the value's text, and its end said once. */
import { announce } from '@verajs/hooks/announce';
import { languageOf, writeText } from '@verajs/components-utils';
import { diagnostic } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';

/** The ring's angle, as a share of a turn: a private property on the bar, which only the ring's rule reads. */
export const ANGLE = '--_vera-progress-at';
/** How far the bar has buffered, as a share of it: a private property only the bar's track reads. */
export const BUFFER = '--_vera-progress-buffer';

/** What is kept of a bar: whether it was seen incomplete and whether it has completed since, and the last text's formatter with the language and unit it was made for. */
export type Seen = { started: boolean; completed: boolean; key: string | undefined; format: Intl.NumberFormat | undefined };
export const seenNone = (): Seen => ({ started: false, completed: false, key: undefined, format: undefined });

/** Only where it differs: a value written many times a second need not restyle the bar each time. */
const setShare = (control: HTMLProgressElement, name: string, share: string): void => {
  if (control.style.getPropertyValue(name) === share) return;
  if (share === '') control.style.removeProperty(name);
  else control.style.setProperty(name, share);
};
/** Its angle where it is a ring, and `buffer`, in the bar's own units, as a share of its `max`: none with none, or while the bar is busy. */
export const draw = (control: HTMLProgressElement, ring: boolean, buffer: string | null): void => {
  if (ring) setShare(control, ANGLE, String(Math.max(control.position, 0)));
  const asked = Number(buffer ?? NaN);
  setShare(control, BUFFER, Number.isFinite(asked) && control.position >= 0 ? String(Math.min(Math.max(asked / control.max, 0), 1)) : '');
};

/** The text's formatter. A unit Intl does not know gives a plain number, and development says so (once: the formatter is kept). */
const formatter = (subject: string, language: string | undefined, unit: string): Intl.NumberFormat => {
  if (unit === '') return new Intl.NumberFormat(language, { style: 'percent' });
  try {
    return new Intl.NumberFormat(language, { style: 'unit', unit });
  } catch {
    if (__DEV__) console.warn(diagnostic('progress', subject, 'progress-bad-unit', __DEV__ && PROSE['progress-bad-unit'](unit)));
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
 * write, so one changed above the text is followed at the next value; the text is written only when it differs.
 */
export const write = (subject: string, seen: Seen, control: HTMLProgressElement, part: Element, unit: string): void => {
  let text = '';
  if (control.position >= 0) {
    const language = languageOf(part);
    const key = `${language ?? ''}|${unit}`;
    if (seen.format === undefined || seen.key !== key) {
      seen.format = formatter(subject, language, unit);
      seen.key = key;
    }
    text = seen.format.format(unit === '' ? wholePercent(control.position) : control.value);
  }
  writeText(part, text);
};

/**
 * **Completion, said at most once per bar, and only when there are words for it.** Only a bar seen incomplete can complete,
 * so one served full says nothing; one that completes, falls back and completes again says nothing more. `from` is what asks, in the page's tree.
 */
export const follow = (from: Element, seen: Seen, control: HTMLProgressElement, words: string | null): void => {
  if (control.position < 1) seen.started = true;
  else if (seen.started && !seen.completed) {
    seen.completed = true;
    const label = (words ?? '').trim();
    if (label !== '') announce(from, label);
  }
};

/** The live regions that would speak a value text at every change. */
export const LIVE = '[aria-live]:not([aria-live="off"]),[role="status"],[role="alert"],[role="log"],output:not([aria-live="off"])';
