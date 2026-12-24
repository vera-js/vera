/**
 * **What `data-vd-untrusted` covers in markup the server is about to render components from.** A component is rendered
 * detached, so its own tree says nothing about where its tag stands; the markup that holds the tag does. The component
 * scan (`scan.ts`) asks here, and the answer goes onto the instance (`_$covered$`, `nodes.ts`), where the directives'
 * server pass reads it.
 *
 * **When in doubt, covered.** The reading is of tags, not of a tree: a region ends at the end tag that matches the
 * element that opened it, and only while every tag inside it nests as written. After one that does not (an end tag
 * for something else than the innermost open element, which a browser may ignore or may honor), everything to the end
 * of the markup is covered. Such a component is served without its directives' first state, and nothing more.
 */
import { ATTRIBUTE_SOURCE } from './parse.js';
import { VOID_ELEMENTS, asciiLower } from './escaping.js';
import { freshScan, scanTag } from './tokenizer.js';
import type { ScannedTag } from './types.js';

/** The directives' marker, never namespaced (`@verajs/directives`, which this package does not import). */
export const UNTRUSTED = 'data-vd-untrusted';
/** Whether the name is anywhere in a text, in any case, as HTML reads attribute names. */
const NAMED = /data-vd-untrusted/i;
/** The elements whose end tag HTML leaves out (its "generate implied end tags" list): an end tag in `CLOSES` ends them too. */
const IMPLIED = new Set(['dd', 'dt', 'li', 'optgroup', 'option', 'p', 'rb', 'rp', 'rt', 'rtc']);
/**
 * **The end tags that end the elements in `IMPLIED` still open inside theirs**, as HTML's parser lists them. Every other
 * one (`</span>`, `</b>`, `</x-card>`) is ignored by a browser while a `<p>` or an `<li>` stands open inside its element,
 * so the element goes on: `<span><p></span>` leaves the span open.
 */
const CLOSES = new Set([
  'address', 'article', 'aside', 'blockquote', 'button', 'caption', 'center', 'dd', 'details', 'dialog', 'dir', 'div', 'dl', 'dt',
  'fieldset', 'figcaption', 'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hgroup', 'li', 'listing', 'main',
  'menu', 'nav', 'ol', 'p', 'pre', 'search', 'section', 'summary', 'td', 'th', 'ul',
]);

/** Whether a start tag, as written from its `<` to its `>`, carries the marker: as an attribute's name, never in a value. */
export const marks = (tag: string): boolean => {
  if (!NAMED.test(tag)) return false;
  for (const read of tag.replace(/^<[^\t\n\f\r />]*/, '').slice(0, -1).matchAll(new RegExp(ATTRIBUTE_SOURCE, 'g')))
    if (asciiLower(read[1]!) === UNTRUSTED) return true;
  return false;
};

/** Where the covered component tags of `markup` start: `null` when the markup never writes the marker's name, nearly always. */
export const coveredIn = (markup: string): ReadonlySet<number> | null => {
  if (!NAMED.test(markup)) return null;
  const covered = new Set<number>();
  const tags: ScannedTag[] = [];
  scanTag(markup, freshScan(0), undefined, tags, true);
  /** The elements open in the region being read, its own first; empty outside one. */
  const open: string[] = [];
  let unsure = false;
  for (const { at, end, name, closing, live } of tags) {
    /** `<template>` content is inert and holds no tag here, and its end tag is not reported, so neither is followed. */
    if (name === 'template') continue;
    if (closing) {
      if (unsure || open.length === 0) continue;
      while (open.length > 1 && CLOSES.has(name) && open[open.length - 1] !== name && IMPLIED.has(open[open.length - 1]!)) open.pop();
      if (open[open.length - 1] === name) open.pop();
      else unsure = true;
      continue;
    }
    const tag = markup.slice(at, end);
    const marked = marks(tag);
    if (marked || unsure || open.length > 0) covered.add(at);
    if (unsure || (live && VOID_ELEMENTS.has(name))) continue;
    if (marked) open.push(name);
    /** `/>` closes an element only in SVG and MathML, their roots included. */
    else if (open.length > 0 && !(tag.endsWith('/>') && (!live || name === 'svg' || name === 'math'))) open.push(name);
  }
  return covered;
};
