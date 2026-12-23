/**
 * **What may be drawn from a document that others wrote**: one list, for what a node draws of itself and for what is pasted. No editor is known here: an answer is the
 * array that ProseMirror's `toDOM` gives, `[tag, attributes?, ...children]`, with text as a string and `0` for the place of the content.
 *
 * The list is of what is allowed. What is not on it is refused in a drawing, and taken out of a paste with its text kept. It makes no server's cleaning needless: a
 * form can be sent without any editor.
 */

import { misuse } from '@verajs/shared-utils';
import { PROSE } from '../diagnostics.js';

/** Kinds of a value: any text, or an address whose scheme is looked at. */
export type MarkupKind = 'text' | 'url';
/** An element that a plugin allows beside ours: a name, or one with attributes of its own. */
export type MarkupElement = string | { readonly tag: string; readonly attributes: Readonly<Record<string, MarkupKind>> };
type Names = Readonly<Record<string, MarkupKind>>;

const EVERY: Names = { class: 'text', dir: 'text', lang: 'text', title: 'text', role: 'text' };
const CELL: Names = { colspan: 'text', rowspan: 'text', headers: 'text', scope: 'text', abbr: 'text' };
const MEDIA: Names = { src: 'url', controls: 'text', loop: 'text', muted: 'text', preload: 'text' };

/** Ours, with what each has beside `EVERY`, `data-…` and `aria-…`. `id`, `name`, `slot` and `is` are none's: they reach into the page around. */
const ELEMENTS: ReadonlyMap<string, Names> = new Map<string, Names>([
  ...'abbr aside b bdi bdo blockquote br caption cite code dd del details div dl dt em figcaption figure h1 h2 h3 h4 h5 h6 hr i ins kbd mark p pre q s samp section small span strong sub summary sup table tbody tfoot thead tr u ul var wbr'
    .split(' ')
    .map((tag): [string, Names] => [tag, {}]),
  ['a', { href: 'url', target: 'text', rel: 'text', hreflang: 'text' }],
  ['col', { span: 'text' }],
  ['colgroup', { span: 'text' }],
  ['img', { src: 'url', alt: 'text', width: 'text', height: 'text', loading: 'text', decoding: 'text' }],
  ['li', { value: 'text' }],
  ['ol', { start: 'text', reversed: 'text', type: 'text' }],
  ['td', CELL],
  ['th', CELL],
  ['time', { datetime: 'text' }],
]);

/** What a plugin may name and then gets these for. An element of any other name has `EVERY`, and what is said with it. */
const NAMED: ReadonlyMap<string, Names> = new Map<string, Names>([
  ['audio', MEDIA],
  ['video', { ...MEDIA, poster: 'url', width: 'text', height: 'text', playsinline: 'text' }],
  ['source', { src: 'url', type: 'text', media: 'text' }],
  ['track', { src: 'url', kind: 'text', srclang: 'text', label: 'text', default: 'text' }],
]);

/** An address under these names on every element, whatever a plugin says of them: `href` runs on an `area` too. */
const ADDRESSES = ['cite', 'href', 'poster', 'src'];

/**
 * Never, whoever names it: it runs, loads or styles by itself, holds a document of its own, or is another namespace, where an animation can write an address, or is read as raw text, so that its HTML read again is another. A paste
 * loses what is in them too.
 */
const NEVER = new Set('script iframe object embed base frame frameset applet fencedframe portal link meta style template svg math noscript noembed noframes xmp plaintext'.split(' '));
/** Never an attribute's name: handlers, and what reaches out of the element or is an address under another name. */
const REACHES = /^(?:on.*|id|name|slot|is|style|srcdoc|srcset|imagesrcset|form.*|action|ping|background|data|autofocus|popover.*|command.*|http-equiv|nonce|xmlns.*|.*[\s:].*)$/;
const TAG = /^[a-z][a-z0-9]*(?:-[a-z0-9-]*)?$/;

/** Whether an address may be followed or loaded. Read as the engine does, which strips what a pattern on the text would be fooled by; a relative one is the page's own. */
export const isSafeAddress = (value: string): boolean => {
  try {
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(new URL(value, 'https://relative.invalid/').protocol);
  } catch {
    return false;
  }
};

/** Whether an address is a picture written in the address itself: it runs nothing where a picture is drawn, an SVG's script among it. */
export const isPictureData = (value: string): boolean => /^ *data:image\//i.test(value);

/** A custom property's value that can load nothing and end nothing: no quote, backslash, semicolon or brace, and no function that takes an address. */
const isPlainStyle = (value: string): boolean => /^[\w#.%,\s()+*/-]+$/.test(value) && !/(?:url|src|image|image-set|cross-fade|element|paint)\s*\(/i.test(value) && !value.includes('/*');

/** `style` has one door: custom properties, each with a value that passed the node's own `validate`. */
const isStyle = (text: string, passed: (value: string) => boolean): boolean =>
  text.split(';').every((each) => {
    if (each.trim() === '') return true;
    const found = /^\s*--[a-z][\w-]*\s*:\s*(.*?)\s*$/i.exec(each);
    return found !== null && isPlainStyle(found[1]) && passed(found[1]);
  });

const isPlain = (value: unknown): value is string | number | boolean | null => value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean';

export type MarkupCheck = {
  /** What is wrong with a drawing, in words for the plugin's author, or null. `passed` answers for a value that the node's own `validate` let through. */
  refused: (answer: unknown, passed?: (value: string) => boolean) => string | null;
  /** The first of a node's attributes that has no `validate` and is neither text, a number, a boolean nor null: an array from a document's JSON would be an element. */
  badValue: (values: Readonly<Record<string, unknown>>, spec: Readonly<Record<string, { validate?: unknown } | undefined>>) => string | null;
  /**
   * The body of a document that loads and runs nothing, with only what is allowed in it. It is for an editor's parser, whose schema drops what it does not name, and
   * never for a page: `class` and `data-…` are kept, and a page's styles and libraries listen to them. Parsed by `doc`'s own window, the
   * field's: a global `DOMParser` is another realm's in a frame, and there is none in a server's DOM.
   */
  clean: (html: string, doc: Document) => HTMLElement;
  /**
   * The same on a body already parsed. With `note` it is the page's own text and not a paste: each element that stays is handed to it first, with every attribute it
   * has, and an `img` may have its picture in its address.
   */
  scrub: (body: HTMLElement, note?: (element: Element) => void) => HTMLElement;
};

/** The body of `html` in a document that loads and runs nothing, parsed by `doc`'s own window. */
export const parsedBy = (html: string, doc: Document): HTMLElement => {
  /** Never the global parser instead: that is another realm's in a frame, the very thing parsing by `doc` is for. */
  const win = doc.defaultView as (Window & typeof globalThis) | null;
  if (win === null) throw new Error(misuse('clean', 'rich-text-editor-no-window', __DEV__ && PROSE['rich-text-editor-no-window']()));
  return new win.DOMParser().parseFromString(html, 'text/html').body;
};

/** Throws where `elements` names what can never be. */
export const markupCheck = (elements: readonly MarkupElement[] = []): MarkupCheck => {
  const allowed = new Map(ELEMENTS);
  for (const each of elements) {
    const { tag, attributes } = typeof each === 'string' ? { tag: each, attributes: {} } : each;
    if (NEVER.has(tag) || !TAG.test(tag)) throw new Error(misuse('elements', 'rich-text-editor-not-allowed', __DEV__ && PROSE['rich-text-editor-not-allowed'](`"${tag}" can't be an element of a document`)));
    for (const name of Object.keys(attributes)) if (name !== name.toLowerCase() || REACHES.test(name)) throw new Error(misuse('elements', 'rich-text-editor-not-allowed', __DEV__ && PROSE['rich-text-editor-not-allowed'](`"${name}" can't be an attribute of "${tag}"`)));
    const addresses = ADDRESSES.filter((name) => Object.hasOwn(attributes, name)).map((name) => [name, 'url'] as const);
    allowed.set(tag, { ...attributes, ...Object.fromEntries(addresses), ...(ELEMENTS.get(tag) ?? NAMED.get(tag)) });
  }
  const kindOf = (tag: string, name: string): MarkupKind | null => {
    const own = allowed.get(tag) ?? {};
    if (Object.hasOwn(own, name)) return own[name];
    if (Object.hasOwn(EVERY, name)) return EVERY[name];
    return /^(?:data|aria)-[a-z0-9_.-]+$/.test(name) ? 'text' : null;
  };
  const takes = (tag: string, name: string, value: string): boolean => {
    const kind = kindOf(tag, name);
    /** The page that is opened must not reach ours, nor a link another frame. */
    if (name === 'target') return kind !== null && /^_(?:blank|self)$/i.test(value);
    if (name === 'rel') return kind !== null && !/(?:^|\s)opener(?:\s|$)/i.test(value);
    return kind === 'text' || (kind === 'url' && isSafeAddress(value));
  };

  const refused: MarkupCheck['refused'] = (answer, passed = () => false) => {
    if (typeof answer === 'string') return null;
    if (!Array.isArray(answer)) return 'a drawing is an array, not a node or an object';
    const [tag, ...rest] = answer as unknown[];
    if (typeof tag !== 'string' || !allowed.has(tag)) return `the element ${JSON.stringify(tag) ?? String(tag)} is not allowed`;
    const [first] = rest;
    const hasOwn = typeof first === 'object' && first !== null && !Array.isArray(first);
    if (hasOwn) {
      /** A DOM node, or `{ dom }`: what is in it is not seen here. */
      if ('nodeType' in first || 'dom' in first) return `a drawing of <${tag}> holds a node`;
      /** With the inherited ones, as the one who draws reads them: a merged `__proto__` from a document's JSON has no name of its own. */
      for (const name in first) {
        const value = (first as Record<string, unknown>)[name];
        /** Not written by the one who draws. */
        if (value === null || value === undefined) continue;
        if (!isPlain(value)) return `${name} of <${tag}> is not text`;
        /** A picture in its own address: from the page's text alone, by a `validate` that let it through. */
        if (tag === 'img' && name === 'src' && isPictureData(String(value)) && passed(String(value))) continue;
        if (name === 'style' ? !isStyle(String(value), passed) : !takes(tag, name, String(value))) return `${name}=${JSON.stringify(String(value))} of <${tag}> is not allowed`;
      }
    }
    for (const child of hasOwn ? rest.slice(1) : rest) {
      const wrong = child === 0 ? null : refused(child, passed);
      if (wrong !== null) return wrong;
    }
    return null;
  };

  const scrub: MarkupCheck['scrub'] = (body, note) => {
    for (const { name } of [...body.attributes]) body.removeAttribute(name);
    let gone: Element | null = null;
    for (const node of [...body.querySelectorAll('*')]) {
      /** What is in one that goes is gone with it. */
      if (gone !== null && (gone as Element).contains(node)) continue;
      const tag = node.localName;
      if (NEVER.has(tag)) {
        gone = node;
        node.remove();
      } else if (!allowed.has(tag)) {
        /** By a fragment: a paste can have more children than a call takes arguments. */
        const all = body.ownerDocument.createDocumentFragment();
        while (node.firstChild !== null) all.append(node.firstChild);
        node.replaceWith(all);
      } else {
        note?.(node);
        for (const { name, value } of [...node.attributes]) if (!takes(tag, name, value) && !(note !== undefined && tag === 'img' && name === 'src' && isPictureData(value))) node.removeAttribute(name);
      }
    }
    /** A comment holds nothing a document keeps, and Word's hold much. */
    const comments = body.ownerDocument.createTreeWalker(body, 128);
    const found: Node[] = [];
    while (comments.nextNode()) found.push(comments.currentNode);
    for (const each of found) (each as Comment).remove();
    return body;
  };

  return {
    refused,
    scrub,
    badValue: (values, spec) => {
      for (const name in values) if (!isPlain(values[name]) && (Object.hasOwn(spec, name) ? spec[name]?.validate : undefined) === undefined) return name;
      return null;
    },
    clean: (html, doc) => scrub(parsedBy(html, doc)),
  };
};
