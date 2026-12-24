/**
 * **`parsePage`: a whole rendered page as a document a post-render pass can edit** (2026-12-17). A render returns a
 * string, and the shim's global document never holds the page around the root, so a pass that needs the page's
 * `<head>` (motion's `renderMotion`, which writes its sheet there) had to bring a full DOM such as jsdom. This parses
 * the page's head and body with the server DOM's own parser, and gives the page back as a string.
 *
 * **What it promises.** Everything outside the head's and the body's interiors (the doctype, the `<html>`, `<head>`
 * and `<body>` tags with their attributes, comments and whitespace between them) is kept byte for byte, and so is an
 * interior nothing edited: it is given back from its own bytes while its tree still serializes as it did when parsed.
 * An edited interior is serialized: each text, comment and tag nobody edited keeps its own bytes there too. Line
 * breaks are normalized first (CRLF and CR to LF), as every engine's parser does, so the string comes back with LF line
 * breaks.
 *
 * **What it refuses, loudly.** A page without an explicit `<head>`, `</head>` and `<body>`, a second one of them,
 * content between the parts that a browser would move, or an interior this parser declines throws `ssr-page-declined`
 * naming the reason. A browser infers the missing tags and moves the stray content; guessing at either would build a
 * tree no browser builds, which is the one thing this DOM exists not to do (CODE-PRINCIPLES: when in doubt, reject).
 */
import { UNTRUSTED, marks } from './cover.js';
import { createElement, pageCollection, parsedPart } from './nodes.js';
import type { ElementShim } from './nodes.js';
import { rawTextCloserAt, RAW_TEXT_TAGS, TEXT_ONLY_TAGS } from './tokenizer.js';
import { RAW_TEXT_ELEMENTS, asciiLower, commentEnd } from './escaping.js';
import { PROSE } from './diagnostics.js';
import { own, ssrMisuse } from './report.js';
import type { SsrPage } from './types.js';

/** Elements whose content is text up to their own end tag: a `</head>` inside a `<script>`'s string splits nothing. */
const AS_TEXT = new Set([...RAW_TEXT_ELEMENTS, ...RAW_TEXT_TAGS, ...TEXT_ONLY_TAGS]);

/** The tags the split is made at. */
type Part = 'head' | '/head' | 'body' | '/body';

/**
 * What may sit outside the interiors once the comments are out: whitespace, the doctype, and (before the head) the
 * `<html>` tag. **The comments come out by the scan's own offsets, never by a pattern here**: one that matches a comment
 * inside a repeated group can end it at any later `-->`, so a page with a stray character after n comments was tried
 * 2^n ways (24 of them took 158 ms, each one more doubling it).
 */
const BEFORE = /^(?:\s|<!doctype[^>]*>|<html(?:[\t\n\f\r /][^>]*)?>)*$/i;
const BETWEEN = /^\s*$/;
const AFTER = /^(?:\s|<\/html\s*>)*$/i;

const declined = (why: string): Error => own(new Error(ssrMisuse('ssr-page-declined', PROSE['ssr-page-declined']!(why))));

/** Where a start tag that opens at `open` ends: past its `>`, with a quoted attribute value skipped whole. */
const tagEnd = (html: string, open: number): number => {
  let afterEquals = false;
  for (let at = open + 1; at < html.length; at++) {
    const c = html[at];
    if (c === '>') return at + 1;
    if (afterEquals && (c === '"' || c === "'")) {
      const close = html.indexOf(c, at + 1);
      if (close < 0) return -1;
      at = close;
      afterEquals = false;
    } else if (c === '=') afterEquals = true;
    else if (c !== ' ' && c !== '\t' && c !== '\n' && c !== '\f' && c !== '\r') afterEquals = false;
  }
  return -1;
};

/** The tag name that starts at `from` (lowercased), up to whitespace, `/` or `>`. */
const nameAt = (html: string, from: number): string => {
  let end = from;
  while (end < html.length && !/[\t\n\f\r />]/.test(html[end]!)) end++;
  return asciiLower(html.slice(from, end));
};

/**
 * The start and end offsets of the four split tags, found in one forward scan that steps over comments, the doctype
 * and every raw-text element's content (with the tokenizer's own closer search), so only real tags count. The comments
 * it steps over are given back too, in order.
 */
const splitAt = (html: string): { at: Record<Part, [number, number]>; comments: [number, number][] } => {
  const comments: [number, number][] = [];
  const found: Partial<Record<Part, [number, number]>> = {};
  const note = (part: Part, start: number, end: number): void => {
    if (found[part]) throw declined(`it has more than one <${part}>`);
    found[part] = [start, end];
  };
  for (let at = html.indexOf('<'); at !== -1; at = html.indexOf('<', at + 1)) {
    if (html.startsWith('<!--', at)) {
      const end = commentEnd(html, at);
      if (end <= 0) throw declined('a comment is never closed');
      comments.push([at, end]);
      at = end - 1;
      continue;
    }
    if (html[at + 1] === '!' || html[at + 1] === '?') {
      const close = html.indexOf('>', at);
      if (close < 0) break;
      at = close;
      continue;
    }
    const closing = html[at + 1] === '/';
    const name = nameAt(html, at + (closing ? 2 : 1));
    /** A `<` not followed by an ASCII letter is text, as the tokenizer reads it. */
    if (!/^[a-z]/.test(name)) continue;
    const end = tagEnd(html, at);
    if (end < 0) throw declined(`the tag at offset ${at} is never closed`);
    if (name === 'head' || name === 'body') note(closing ? `/${name}` : name, at, end);
    if (!closing && AS_TEXT.has(name)) {
      const closer = name === 'plaintext' ? -1 : rawTextCloserAt(html, end, name);
      if (closer < 0) throw declined(`<${name}> is never closed`);
      at = closer;
      continue;
    }
    at = end - 1;
  }
  if (!found.head || !found['/head'] || !found.body) throw declined('it needs an explicit <head>, </head> and <body>');
  if (!(found.head[1] <= found['/head'][0] && found['/head'][1] <= found.body[0])) throw declined('its <head> and <body> are out of order');
  return { at: found as Record<Part, [number, number]>, comments };
};

/**
 * A head or body element holding `markup`'s nodes, parsed now with the server DOM's own parser (`innerHTML`'s, minus
 * its exact-or-nothing rule: a page's interior is given back from its own bytes while nothing edits it, so the parse
 * need not reproduce them, and `&copy;` or `<P>` in a page is no reason to refuse it). Markup the parser declines
 * outright is a refusal, not a silent string.
 */
const part = (name: 'head' | 'body', markup: string): ElementShim => {
  const element = parsedPart(name, markup);
  if (!element) throw declined(`the <${name}>'s markup is more than this parser will guess at`);
  return element;
};

/**
 * Parses a whole rendered page into a head and a body a post-render pass can query and edit, and gives the page back
 * with `toString()`.
 *
 * @param html the page, with an explicit `<head>`, `</head>` and `<body>`
 * @returns a page: `head`, `body`, `createElement`, `querySelector`/`querySelectorAll` over both (head first), `toString`
 * @throws when the page is one this parser will not guess at (`ssr-page-declined`); parse it with a full DOM instead
 */
export const parsePage = (html: string): SsrPage => {
  if (typeof html !== 'string') throw declined('it is not a string');
  const page = html.replace(/\r\n?/g, '\n');
  const { at, comments } = splitAt(page);
  /** The page from `from` to `to` with a space for each comment. */
  const uncommented = (from: number, to: number): string => {
    let text = '';
    for (const [start, end] of comments) {
      if (start < from || end > to) continue;
      text += `${page.slice(from, start)} `;
      from = end;
    }
    return text + page.slice(from, to);
  };
  const bodyEnd = at['/body'] ? at['/body'][0] : page.search(/<\/html[\t\n\f\r ]*>/i) >= 0 ? page.search(/<\/html[\t\n\f\r ]*>/i) : page.length;
  if (at['/body'] && at['/body'][0] < at.body[1]) throw declined('its </body> comes before its <body>');
  const before = page.slice(0, at.head[1]);
  const between = page.slice(at['/head'][0], at.body[1]);
  const after = page.slice(bodyEnd);
  if (!BEFORE.test(uncommented(0, at.head[0]))) throw declined('something other than the doctype, <html> and comments comes before <head>');
  if (!BETWEEN.test(uncommented(at['/head'][1], at.body[0]))) throw declined('something other than whitespace and comments sits between </head> and <body>');
  if (!AFTER.test(uncommented(at['/body'] ? at['/body'][1] : bodyEnd, page.length))) throw declined('something other than whitespace and comments follows </body>');
  const headSource = page.slice(at.head[1], at['/head'][0]);
  const bodySource = page.slice(at.body[1], bodyEnd);
  const head = part('head', headSource);
  const body = part('body', bodySource);
  /**
   * **`data-vd-untrusted` on the `<html>` or `<body>` tag**, which are kept as text: the head and the body carry it in
   * their place, so a pass finds it from any element under it, and a query answers the part that carries it.
   */
  const whole = marks(/<html(?:[\t\n\f\r /][^>]*)?>/i.exec(uncommented(0, at.head[0]))?.[0] ?? '');
  const covered = [
    ...(whole || marks(page.slice(...at.head)) ? [head] : []),
    ...(whole || marks(page.slice(...at.body)) ? [body] : []),
  ];
  for (const element of covered) element.setAttribute(UNTRUSTED, '');
  /** What each interior serializes to as parsed: while it still does, nothing edited it, and its own bytes go back. */
  const headParsed = head.innerHTML;
  const bodyParsed = body.innerHTML;
  const given = (element: ElementShim, parsed: string, source: string): string => {
    const now = element.innerHTML;
    return now === parsed ? source : now;
  };
  const within = (element: ElementShim, selector: string): ElementShim[] => {
    const found = element.querySelectorAll(selector) as unknown as ElementShim[];
    return covered.includes(element) && element.matches(selector) ? [element, ...found] : [...found];
  };
  const both = (selector: string) => pageCollection([...within(head, selector), ...within(body, selector)]);
  return {
    /** A document's node type: a post-render pass tells the page from a shadow root by it, as it would a real one. */
    nodeType: 9,
    head,
    body,
    createElement: (name: string) => createElement(name),
    querySelector: (selector: string) =>
      covered.length > 0 ? (both(selector)[0] ?? null) : (head.querySelector(selector) ?? body.querySelector(selector)),
    querySelectorAll: both,
    toString: () => before + given(head, headParsed, headSource) + between + given(body, bodyParsed, bodySource) + after,
  } as unknown as SsrPage;
};
