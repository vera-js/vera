/**
 * **The accessible name of the author's control, computed (development only).** A reading of the accname steps a
 * button or link takes, enough to tell "no name", "empty name" and "name without the visible text" apart:
 * `aria-labelledby` (each id's text), then `aria-label`, then the content, then `title`. Content skips `hidden` and
 * `aria-hidden="true"` subtrees and this element's own pending mark, and takes an element's `aria-label`, an image's
 * `alt` and an SVG's `<title>` in place of its children. It is a check, not the engine's computation: the browser rows
 * compare it with Playwright's accessibility snapshot on the corpus.
 */
import { flat } from './decide.js';
import type { NameReading } from './decide.js';

const skipped = (el: Element): boolean =>
  el.hasAttribute('hidden') || el.getAttribute('aria-hidden') === 'true' || el.hasAttribute('data-vera-button-mark');

/** An SVG's own `<title>` child, read by walking its children: a selector is not needed for one level. */
const titleOf = (svg: Element): string => {
  for (const child of svg.children) if (child.localName === 'title') return child.textContent ?? '';
  return '';
};

/** The name content gives (accname's "name from content"), for one subtree. */
const fromContent = (node: Node): string => {
  let out = '';
  for (const child of node.childNodes) {
    if (child.nodeType === 3) out += child.textContent ?? '';
    else if (child.nodeType === 1) {
      const el = child as Element;
      if (skipped(el)) continue;
      const label = el.getAttribute('aria-label');
      if (label !== null && flat(label) !== '') out += ` ${label} `;
      else if (el.localName === 'img') out += ` ${el.getAttribute('alt') ?? ''} `;
      else if (el.localName === 'svg') out += ` ${titleOf(el)} `;
      else out += ` ${fromContent(el)} `;
    }
  }
  return out;
};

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
  const ids = control.getAttribute('aria-labelledby');
  if (ids !== null) {
    const root = control.getRootNode() as Document | ShadowRoot;
    let name = '';
    for (const id of ids.split(/\s+/)) {
      const target = id === '' ? null : root.getElementById(id);
      if (target !== null) name += ` ${fromContent(target)} `;
    }
    return { name: flat(name), visible, explicit: true };
  }
  const label = control.getAttribute('aria-label');
  if (label !== null) return { name: flat(label), visible, explicit: true };
  const content = flat(fromContent(control));
  return { name: content !== '' ? content : flat(control.getAttribute('title') ?? ''), visible, explicit: false };
};
