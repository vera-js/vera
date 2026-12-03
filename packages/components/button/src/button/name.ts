/**
 * **The accessible name of the author's control, computed (development only).** The accname steps a button or link
 * takes, read by components-utils as every component reads them, enough to tell "no name", "empty name" and "name
 * without the visible text" apart: `aria-labelledby` and `aria-label` (`ownLabel`), then the content (`contentName`),
 * then `title`, which is a button's own step. This element's pending mark is left out of each. It is a check, not the
 * engine's computation: the browser rows compare it with Playwright's accessibility snapshot on the corpus.
 */
import { contentName, ownLabel } from '@verajs/components-utils';
import { flat } from './decide.js';
import type { NameReading } from './decide.js';

/** The text a sighted user sees: every text node not under a hidden subtree or the pending mark (aria-hidden shows). */
const seen = (node: Node): string => {
  let out = '';
  for (const child of node.childNodes) {
    if (child.nodeType === 3) out += child.textContent ?? '';
    else if (child.nodeType === 1 && !(child as Element).hasAttribute('hidden') && !(child as Element).hasAttribute('data-vera-button-mark'))
      out += ` ${seen(child)} `;
  }
  return out;
};

export const readName = (control: Element): NameReading => {
  const visible = flat(seen(control));
  const marks = [...control.querySelectorAll('[data-vera-button-mark]')];
  if (control.hasAttribute('aria-labelledby') || control.hasAttribute('aria-label')) return { name: ownLabel(control, marks), visible, explicit: true };
  const content = contentName(control, marks);
  return { name: content !== '' ? content : flat(control.getAttribute('title') ?? ''), visible, explicit: false };
};
