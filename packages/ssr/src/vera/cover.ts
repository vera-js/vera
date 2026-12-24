/**
 * **What `data-vd-untrusted` covers in markup the server is about to render components from.** A component is rendered
 * detached, so its own tree says nothing about where its tag stands; the markup that holds the tag does. The component
 * scan (`scan.ts`) asks here, and the answer goes onto the instance (`_$covered$`, `nodes.ts`), where the directives'
 * server pass reads it.
 *
 * **When in doubt, covered.** The reading is of tags, not of a tree: a region ends at the end tag that matches the
 * element that opened it, and only while every tag inside it nests as written. After an end tag for something else
 * than the innermost open element, which a browser may ignore or may honor, everything to the end of the markup is
 * covered; so it is after a `</form>` that may have left an element open (`REOPENED`), and after a form in a form. Such a
 * component is served without its directives' first state, and nothing more.
 */
import { ATTRIBUTE_SOURCE } from './parse.js';
import { UNTRUSTED, VOID_ELEMENTS, asciiLower } from './escaping.js';
import { freshScan, scanTag } from './tokenizer.js';
import type { ElementShim } from './nodes.js';
import type { ScannedTag } from './types.js';

export { UNTRUSTED };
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

/**
 * **The elements a browser opens again** when something else ended them first (HTML's formatting elements): in
 * `<p><b><form>` the form ends the `<p>` and the `<b>` with it, and the form's first text stands in a new `<b>`. Every end
 * tag but one ends those with its element. `</form>` ends the form alone, so what follows goes on inside that `<b>`,
 * inside the form.
 */
const REOPENED = new Set(['a', 'b', 'big', 'code', 'em', 'font', 'i', 'nobr', 's', 'small', 'strike', 'strong', 'tt', 'u']);

/** Whether a start tag, as written from its `<` to its `>`, carries the marker: as an attribute's name, never in a value. */
export const marks = (tag: string): boolean => {
  if (!NAMED.test(tag)) return false;
  for (const read of tag.replace(/^<[^\t\n\f\r />]*/, '').slice(0, -1).matchAll(new RegExp(ATTRIBUTE_SOURCE, 'g')))
    if (asciiLower(read[1]!) === UNTRUSTED) return true;
  return false;
};

/**
 * **Which component tags of `markup`, which belongs to `host`, are covered**: every one (`true`), when `host` is itself;
 * else those that start where the set says; `null` when the markup never writes the marker's name, nearly always.
 *
 * `host` is asked here and not by the scan that calls this. Optimized code that reads a field holds the object's hidden
 * class, a component's own dies with its render, and V8 throws such code away at the next major collection: read in the
 * scan, these two fields cost a page of 25 components 4.4% more instructions. This function is too big for V8 to inline
 * into the scan, and `tests/ssr-inlining-budget.test.mjs` holds it so.
 *
 * `named` is what the scan saw while it read the same markup (`ScannedTags`). Searched for here instead, the name cost 6,400
 * instructions a page of 25 components, 0.4% of its render.
 */
export const coveredIn = (markup: string, host: Pick<ElementShim, '_$covered$' | '_attributes'>, named: boolean = NAMED.test(markup)): true | ReadonlySet<number> | null => {
  if (host._$covered$ || host._attributes.has(UNTRUSTED)) return true;
  if (!named) return null;
  const covered = new Set<number>();
  const tags: ScannedTag[] = [];
  scanTag(markup, freshScan(0), undefined, tags, true);
  const open: string[] = [];
  /**
   * Where the marked ones stand in `open`, the last the innermost: empty outside a region. Each ends at its own end tag
   * alone: one an outer end tag would end by the way may still be open in a browser, which ignores that tag where a
   * start tag (`<button>` in a `<button>`) already ended the outer element.
   */
  const regions: number[] = [];
  let unsure = false;
  /** Whether an end tag before the region matched nothing, so an element to open again may be left from there. */
  let untidy = false;
  for (const { at, end, name, closing, live } of tags) {
    /** `<template>` content is inert and holds no tag here, and its end tag is not reported, so neither is followed. */
    if (name === 'template') continue;
    /**
     * `<body>` and `<html>` end nothing and are never opened twice: what follows an end tag of theirs goes on where it
     * was, and a second start tag gives its attributes to the one that stands. A marked one covers everything.
     */
    if (name === 'body' || name === 'html') {
      if (!closing && marks(markup.slice(at, end))) return new Set(tags.map((other) => other.at));
      continue;
    }
    if (closing) {
      if (unsure) continue;
      while (open.length > (regions.at(-1) ?? -1) + 1 && CLOSES.has(name) && open[open.length - 1] !== name && IMPLIED.has(open[open.length - 1]!)) open.pop();
      if (open.length > 0 && open[open.length - 1] === name) {
        open.pop();
        /** A form inside the region counts as well: it may carry the marker itself. */
        if (name === 'form' && regions.length > 0) unsure = untidy || open.some((outer) => REOPENED.has(outer));
        if (open.length === regions.at(-1)) regions.pop();
      } else if (regions.length > 0) unsure = true;
      else {
        untidy = true;
        open.length = 0;
      }
      continue;
    }
    const tag = markup.slice(at, end);
    const marked = marks(tag);
    if (marked || unsure || regions.length > 0) covered.add(at);
    /** A form in a form: a browser ignores its start tag, and its end tag may use up the outer form's, which then never closes. */
    if (name === 'form' && regions.length > 0 && open.includes(name)) unsure = true;
    if (unsure || (live && VOID_ELEMENTS.has(name))) continue;
    /** `/>` closes an element only in SVG and MathML, their roots included. */
    if (!marked && tag.endsWith('/>') && (!live || name === 'svg' || name === 'math')) continue;
    if (marked) regions.push(open.length);
    open.push(name);
  }
  return covered;
};
