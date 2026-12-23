/**
 * **What the page's own HTML may keep, and what of it the editor shows**: one table by the attribute's name, and the checks of a value that it names. Pure: no
 * editor and no document is known here.
 *
 * The rule is the other way around from the markup check's, which is for a plugin's drawing and for a paste: **only what runs is refused**, and every other name
 * is kept, one nobody knows too, since the page wrote it and the editor only gives it back. What is shown is a short list all the same, so a name a browser gives a
 * meaning tomorrow is not live in the editor. A refused attribute is never taken out in silence: the text stays in the textarea, and the attribute is named.
 */
import { isDirective } from './directives.js';
import { NEVER, isPictureData, isSafeAddress } from './markup-check.js';

/**
 * What a value is held to: `refused` whatever it is, `any` at all, an `address` a link may have, a `picture`'s (that, or one written in the address), `candidates`
 * (a `srcset`) and `addresses` (words), each one of them held to it, a `style` and a `rel` by their own checks, and `other`: any that is no script's address.
 */
export type Held = 'refused' | 'any' | 'address' | 'picture' | 'candidates' | 'addresses' | 'style' | 'rel' | 'other';
/** Whether the editor shows it: on every element, on a list and its items alone, or some of its declarations. */
export type Shown = 'yes' | 'lists' | 'some';

/** An attribute as the page wrote it. */
export type Pair = readonly [name: string, value: string];
/**
 * **What the schema does not name of an element of the page's**, on the node or the mark it became. Each part is there only where it says something:
 *
 * - `attributes`, in their order; and on the elements the drawing has inside, by tag, `inner`.
 * - `tag`, where the drawing has another (`b` for `strong`).
 * - `bare`: a holder's first words had no `<p>` around them; on a paragraph, its own words.
 * - `lacks`: elements of the drawing the page did not write (a `pre` with no `code`).
 * - `before` a block, and `after` the last one in a holder: what stood there, in the page's characters.
 * - `nth`: of two marks over the same words, the one with the lower number is the outer one; and two alike with a number each stay two.
 */
export type Own = {
  readonly attributes: readonly Pair[];
  readonly inner?: Readonly<Record<string, readonly Pair[]>>;
  readonly tag?: string;
  readonly bare?: true;
  readonly lacks?: readonly string[];
  readonly before?: string;
  readonly after?: string;
  readonly nth?: number;
};

/**
 * What a node's or a mark's spec says of what it keeps, under `keeps`: the other tags it may be written with (`b` for a drawing of `strong`), and the elements its
 * drawing has inside whose attributes are kept too (a figure's `img`). With `pageOnly` it is read from the page's own text and from nothing else, and
 * with `source` it is written as its `html` says. One list for the reader, for `validate`, for the editor's drawing and for the writer.
 */
export type Keeps = { readonly tags?: readonly string[]; readonly inner?: readonly string[]; readonly pageOnly?: true; readonly source?: true };
export const keepsOf = (spec: object): Keeps => (spec as { keeps?: Keeps }).keeps ?? {};
/** The bag of a node or a mark, by its attributes. */
export const ownOf = (attrs: Readonly<Record<string, unknown>>): Own | null => (attrs.own ?? null) as Own | null;

/** Names by spaces; one that ends in `*` is every name that begins so. The last row is every name that is in none before it. */
export const TABLE: readonly { readonly names: string; readonly value: Held; readonly shown?: Shown }[] = [
  { names: 'on* srcdoc', value: 'refused' },
  { names: 'href action formaction cite data longdesc manifest xlink:href', value: 'address' },
  { names: 'src poster background', value: 'picture' },
  { names: 'srcset imagesrcset', value: 'candidates' },
  { names: 'ping', value: 'addresses' },
  { names: 'style', value: 'style', shown: 'some' },
  { names: 'rel', value: 'rel' },
  /** The look, the language and the numbers of a list: they change how a text reads, and do nothing else. */
  { names: 'class lang dir align width height start reversed', value: 'any', shown: 'yes' },
  { names: 'type value', value: 'any', shown: 'lists' },
  /** Prose: "javascript: the good parts" is a title. */
  { names: 'title alt aria-* placeholder label content summary abbr', value: 'any' },
  { names: '*', value: 'other' },
];

type Row = (typeof TABLE)[number];
const REST = TABLE[TABLE.length - 1];
const BY_NAME: ReadonlyMap<string, Row> = new Map(TABLE.flatMap((row) => row.names.split(' ').filter((name) => !name.endsWith('*')).map((name): [string, Row] => [name, row])));
const BY_START: readonly (readonly [start: string, row: Row])[] = TABLE.flatMap((row) => row.names.split(' ').filter((name) => name.length > 1 && name.endsWith('*')).map((name) => [name.slice(0, -1), row] as const));
const rowOf = (name: string): Row => BY_NAME.get(name) ?? BY_START.find(([start]) => name.startsWith(start))?.[1] ?? REST;

/** A name as the HTML parser gives one: no capitals, and nothing that would end it where it is written. A document that comes as JSON can hold any. */
const isName = (name: string): boolean => /^[^\t\n\f\r />A-Z\0][^\t\n\f\r />=A-Z\0]*$/.test(name);

/** A document in an address runs its scripts where it is opened. A picture in one, an SVG too, is a lazy picture's placeholder. */
const DOCUMENTS = ['text/html', 'application/xhtml+xml', 'text/xml', 'application/xml'];
/** Read as the engine reads an address, which drops the tabs and new lines in it: a library may follow what is in a `data-href`. */
const isScript = (value: string): boolean => {
  /** An address is read only where there is a scheme to read. */
  if (!value.includes(':')) return false;
  try {
    const { protocol, pathname } = new URL(value);
    return protocol === 'javascript:' || protocol === 'vbscript:' || (protocol === 'data:' && DOCUMENTS.includes(pathname.split(/[;,]/, 1)[0].trim().toLowerCase()));
  } catch {
    return false;
  }
};

/** A `srcset`'s addresses, as the engine takes them: up to a space, less the commas that end it; then what is said of it, up to a comma outside parentheses. */
const candidatesOf = (value: string): string[] => {
  const found: string[] = [];
  const next = /[\t\n\f\r ,]*([^\t\n\f\r ]+)/y;
  const said = /(?:\([^)]*\)?|[^,(])*/y;
  while (next.lastIndex < value.length) {
    const each = next.exec(value);
    if (each === null) break;
    const address = each[1].replace(/,+$/, '');
    found.push(address);
    if (address !== each[1]) continue;
    said.lastIndex = next.lastIndex;
    said.exec(value);
    next.lastIndex = said.lastIndex;
  }
  return found;
};

/** A style's text with its escapes undone: `u\72l(` is `url(`. */
const unescaped = (text: string): string =>
  text.replace(/\\(?:([0-9a-f]{1,6})[\t\n\f\r ]?|([^]))/gi, (_, code: string | undefined, sign: string | undefined) => {
    if (code === undefined) return sign ?? '';
    const point = parseInt(code, 16);
    return point > 0x10ffff ? '' : String.fromCodePoint(point);
  });
/** What ran from a style in an engine of its time, and an address that is a script. `scroll-behavior` is neither. */
const RUNS = /url\(["']*(?:javascript|vbscript):|expression\(|(?<![\w-])behavior:|-moz-binding/i;
/** With its comments and without: inside `url(` a comment's signs are the address's own. */
const isStyle = (text: string): boolean => ![text, text.replace(/\/\*[^]*?(?:\*\/|$)/g, '')].some((each) => RUNS.test(/*@__NOINLINE__*/ unescaped(each).replace(/[\0- ]+/g, '')));

/** Whether the page's attribute may stay, on an element of this tag. Asked of every attribute read, so what it asks stays a call: the minifier would paste a function made anew for each. */
export const isKeepable = (tag: string, name: string, value: string): boolean => {
  if (/*@__NOINLINE__*/ isName(name) === false) return false;
  switch (rowOf(name).value) {
    case 'refused':
      return false;
    case 'any':
      return true;
    case 'address':
      return isSafeAddress(value);
    case 'picture':
      /** An address in a frame's or a sound's `src` is no picture. */
      return isSafeAddress(value) || ((name !== 'src' || tag === 'img') && isPictureData(value));
    case 'candidates':
      return /*@__NOINLINE__*/ candidatesOf(value).every((each) => isSafeAddress(each) || isPictureData(each));
    case 'addresses':
      return value.split(/[\t\n\f\r ]+/).every(isSafeAddress);
    case 'style':
      return isStyle(value);
    case 'rel':
      /** The page a link opens would reach ours. */
      return !/(?:^|[\t\n\f\r ])opener(?:$|[\t\n\f\r ])/i.test(value);
    case 'other':
      return /*@__NOINLINE__*/ isScript(value) === false;
  }
};

/** Whether the editor shows the attribute on an element of this tag. A `style` is not: only some of its declarations are. */
export const isShown = (tag: string, name: string): boolean => {
  const { shown } = rowOf(name);
  return shown === 'yes' || (shown === 'lists' && (tag === 'ol' || tag === 'ul' || tag === 'li'));
};

/**
 * What of a tree could run: an element that can never be, and an attribute that may not stay, by name. What `goes` is asked for with no word said. With `drop` they
 * are taken out. `isTrusted`: directives may be there too.
 */
export const refusedIn = (root: Element | DocumentFragment, goes: (tag: string) => boolean, drop: boolean, isTrusted = true): string[] => {
  const refused = new Set<string>();
  let gone = null as Element | null;
  for (const element of root.querySelectorAll('*')) {
    const { localName } = element;
    if (gone?.contains(element) === true) continue;
    if (NEVER.has(localName)) {
      gone = element;
      if (!goes(localName)) refused.add(`<${localName}>`);
      if (drop || goes(localName)) element.remove();
      continue;
    }
    for (const { name, value } of [...element.attributes])
      if (!isKeepable(localName, name, value) || (!isTrusted && isDirective(name))) {
        refused.add(name);
        if (drop) element.removeAttribute(name);
      }
  }
  return [...refused];
};

/** Whose values are words, the drawing's and the page's side by side; of any other name the drawing's value is the one that counts. */
export const WORDS = ['class', 'rel'];
/** The words of both, each once. */
export const joined = (drawn: string, value: string): string => [...new Set(`${drawn} ${value}`.split(/\s+/))].join(' ').trim();

/**
 * Comments and white space alone: what may stand between two blocks. A comment is read as the parser reads it, so none ends sooner than it seems to; `<?php … ?>` is
 * one to it, up to the first `>`.
 */
export const isBetween = (text: string): boolean => {
  for (let at = 0; at < text.length; ) {
    if ('\t\n\f\r '.includes(text[at])) at++;
    else if (text.startsWith('<?', at)) {
      at = text.indexOf('>', at) + 1;
      if (at === 0) return false;
    } else {
      const end = text.startsWith('<!--', at) ? text.indexOf('-->', at + 4) : -1;
      if (end < 0 || /^-?>|--!>/.test(text.slice(at + 4, end))) return false;
      at = end + 3;
    }
  }
  return true;
};

const isPairs = (tag: string, value: unknown): boolean =>
  Array.isArray(value) && value.every((pair) => Array.isArray(pair) && pair.length === 2 && typeof pair[0] === 'string' && typeof pair[1] === 'string' && isKeepable(tag, pair[0], pair[1]));

/** Whether a value may be a node's or a mark's `own`: the whole table again, so a document that comes as JSON brings nothing the page's text could not. */
export const isOwn = (value: unknown, tags: readonly string[], inner: readonly string[]): boolean => {
  if (value === null) return true;
  if (typeof value !== 'object' || Array.isArray(value)) return false;
  const { tag, bare, lacks, before, after, nth, attributes, inner: inside, ...rest } = value as Record<string, unknown>;
  return (
    Object.keys(rest).length === 0 &&
    (tag === undefined || (typeof tag === 'string' && tags.includes(tag))) &&
    (bare === undefined || bare === true) &&
    /** Looked for by the names of the drawing's own elements, never by these. */
    (lacks === undefined || Array.isArray(lacks)) &&
    [before, after].every((text) => text === undefined || (typeof text === 'string' && isBetween(text))) &&
    (nth === undefined || typeof nth === 'number') &&
    /** As on a picture, the one element whose rules let more through: a node may be any element, and the writer asks again with the one it is. */
    isPairs('img', attributes) &&
    (inside === undefined || (typeof inside === 'object' && inside !== null && Object.entries(inside).every(([name, pairs]) => inner.includes(name) && isPairs(name, pairs))))
  );
};
