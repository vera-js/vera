/**
 * **What the page's own HTML may keep, and what of it the editor shows**: one table by the attribute's name, and the checks of a value that it names. Pure: no
 * editor and no document is known here.
 *
 * The rule is the other way around from the markup check's, which is for a plugin's drawing and for a paste: **only what runs is refused**, and every other name
 * is kept, one nobody knows too, since the page wrote it and the editor only gives it back. What is shown is a short list all the same, so a name a browser gives a
 * meaning tomorrow is not live in the editor. A refused attribute is never taken out in silence: the text stays in the textarea, and the attribute is named.
 */
import { isPictureData, isSafeAddress } from './markup-check.js';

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
 * **What the schema does not name of an element of the page's**, on the node or the mark it became: its attributes in their order, its tag where the drawing has
 * another (`b` for `strong`), `bare` where a holder's first words had no `<p>` around them, and the attributes of the elements the drawing has inside, by tag.
 */
export type Own = { readonly tag?: string; readonly bare?: true; readonly attributes: readonly Pair[]; readonly inner?: Readonly<Record<string, readonly Pair[]>> };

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
const isStyle = (text: string): boolean => ![text, text.replace(/\/\*[^]*?(?:\*\/|$)/g, '')].some((each) => RUNS.test(unescaped(each).replace(/[\0- ]+/g, '')));

/** Whether the page's attribute may stay, on an element of this tag. */
export const isKeepable = (tag: string, name: string, value: string): boolean => {
  if (!isName(name)) return false;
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
      return candidatesOf(value).every((each) => isSafeAddress(each) || isPictureData(each));
    case 'addresses':
      return value.split(/[\t\n\f\r ]+/).every(isSafeAddress);
    case 'style':
      return isStyle(value);
    case 'rel':
      /** The page a link opens would reach ours. */
      return !/(?:^|[\t\n\f\r ])opener(?:$|[\t\n\f\r ])/i.test(value);
    case 'other':
      return !isScript(value);
  }
};

/** Whether the editor shows the attribute on an element of this tag. A `style` is not: only some of its declarations are. */
export const isShown = (tag: string, name: string): boolean => {
  const { shown } = rowOf(name);
  return shown === 'yes' || (shown === 'lists' && (tag === 'ol' || tag === 'ul' || tag === 'li'));
};
