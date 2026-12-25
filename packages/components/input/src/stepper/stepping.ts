/** **The stepper's behavior**: the parts, their presses and the steps they make. */
import { adoptOwnSheet } from '@verajs/components-utils';
import { place } from '../input/place.js';
import { LOOK, SHEET } from './sheet.js';
import { serveSteps } from './steps.js';

/** A stepper span: its part name and the mark every part this element writes carries. */
const ourSpan = (doc: Document, name: string): HTMLSpanElement => {
  const span = doc.createElement('span');
  span.setAttribute('data-vera-part', name);
  span.setAttribute('data-vera-input', '');
  return span;
};

/** The two halves beside `input`, pointer parts only, and what they do. Returns the release. */
const parts = (input: HTMLInputElement): (() => void) => {
  const doc = input.ownerDocument;
  const holder = ourSpan(doc, 'stepper');
  holder.setAttribute('aria-hidden', 'true');
  holder.append(ourSpan(doc, 'step-down'), ourSpan(doc, 'step-up'));
  place(input, holder);
  const release = serveSteps(input, holder);
  return () => {
    release();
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
