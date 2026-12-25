/** Which directives do nothing on which elements, answered from markup alone. For tools: no page loads it. */
import { bindRefuses } from './bind-refuses.js';
import type { BindTarget } from './bind-refuses.js';

/**
 * The elements `text` refuses: `RAW_TEXT` of `./interactions.ts`, written again because that file is a page's entry and
 * would have to export it. Held to what the directive does on every element by `tests/directive-refuses.test.mjs`.
 */
const RAW_TEXT = /^(?:script|style|iframe|noscript|xmp|noembed|noframes|plaintext)$/;

/**
 * The HTML elements with a `value`. `sync` itself asks the element (`'value' in element`), which markup cannot answer, so
 * they are named here, and held to each engine's own by `tests/browser/directive-refuses.test.js`.
 */
const HAS_VALUE = /^(?:button|data|input|li|meter|option|output|param|progress|select|textarea)$/;

/**
 * The code a directive is refused with on this element: the one `rejections()` gives and `diagnostics.json` explains.
 *
 * It answers what the element's name and its attributes' names decide: `text`, `bind-*` (by `bindRefuses`), `sync`, and
 * `each` off a `<template>`. A refusal that depends on a value, on what stands in the element or on the page (an address in
 * `style`, an iframe's `allow`, a second element in an `each`) is the running directive's to say.
 *
 * It says what the directive does, not what is of use: `sync` on a `<button>` is taken. A `<template>` without
 * `data-vd-each` starts no directive at all, so nothing is refused there and nothing works: `null`.
 *
 * @param name The directive without `data-vd-`: `text`, `bind-href`
 * @param element The element it would stand on
 * @return The code, or `null`: not known to be refused. A custom element's `sync` is always `null`, since only the running
 * element says whether it has a `value`
 */
export const directiveRefuses = (name: string, element: BindTarget): string | null => {
  const tag = element.localName.toLowerCase();
  if (name === 'each') return tag === 'template' ? null : 'each-pattern';
  if (tag === 'template' && !element.getAttributeNames().includes('data-vd-each')) return null;
  if (name.startsWith('bind-')) return bindRefuses(name.slice(5), element) ? 'bind-refused-target' : null;
  if (name === 'text') return RAW_TEXT.test(tag) ? 'text-refused-target' : null;
  if (name === 'sync') return HAS_VALUE.test(tag) || tag.includes('-') ? null : 'sync-not-a-control';
  return null;
};
