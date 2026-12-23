/** One start tag of a page, as the browser's parser reads it. */
export type Tag = {
  /** Lower case. */
  name: string;
  /** The first of a repeated name, as the parser keeps it; names in lower case, values with their references read. */
  attributes: Map<string, string>;
  /** Where the tag's `<` is in the page. */
  at: number;
  /** Inside a `<template>`, so it is not in the page until a script puts it there. */
  inert: boolean;
  /** A script's (or another raw text element's) text, and where it starts. None for one with content inside an `<svg>`, where it is markup. */
  text?: string;
  textAt?: number;
};

/** An open element of an `<svg>` or a `<math>`. `html`: what is inside it is HTML again, as in a `<foreignObject>`. */
type Foreign = { name: string; svg: boolean; html: boolean };

/** Elements whose content is text up to their own end tag. `noscript` is one wherever scripts run. */
const RAW = new Set(['script', 'style', 'textarea', 'title', 'xmp', 'iframe', 'noembed', 'noframes', 'noscript']);
/** The HTML tags that end an `<svg>` or a `<math>` they are written in. */
const LEAVES = new Set(('b big blockquote body br center code dd div dl dt em embed h1 h2 h3 h4 h5 h6 head hr i img li listing menu ' +
  'meta nobr ol p pre ruby s small span strong strike sub sup table tt u ul var').split(' '));
const HTML_IN_SVG = new Set(['foreignobject', 'desc', 'title']);
const HTML_IN_MATH = new Set(['mi', 'mo', 'mn', 'ms', 'mtext']);

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const COMMENT = /<!--(?:-?>|[^]*?--!?>)/y;
const TAG = /<(\/?)([a-z][^\t\n\f\r />]*)/iy;
/** A name, then its value: quoted, a quote that never closes, none (`a=>`), or bare, which may hold a quote but not begin with one. */
const ATTRIBUTE = /[\t\n\f\r /]*(?:([^\t\n\f\r />][^\t\n\f\r />=]*)(?:[\t\n\f\r ]*=[\t\n\f\r ]*(?:"([^"]*)"|'([^']*)'|(["'])|(?=>)|([^\t\n\f\r >]+)))?)?/y;

const match = (pattern: RegExp, text: string, at: number): RegExpExecArray | null => {
  pattern.lastIndex = at;
  return pattern.exec(text);
};

/**
 * The references an address or a name is written with. **Any other stays as written** (`&copy;`, and `&amp` with no
 * semicolon, which the parser reads in some places), so a check that judges a value holding `&` counts it as not read.
 */
const decoded = (value: string): string =>
  value.replace(/&(?:#x([\da-f]+)|#(\d+)|(amp|lt|gt|quot|apos));/gi, (whole, hex?: string, decimal?: string, name?: string) => {
    if (name) return NAMED[name] ?? whole;
    const code = hex ? parseInt(hex, 16) : Number(decimal);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });

/** Where a script's text ends: its end tag, but for the one closing a `<script>` written inside `<!--`, which is text too. */
const scriptEnd = (page: string, from: number): number => {
  const token = /<!--|-->|<(\/?)script(?=[\t\n\f\r />])/gi;
  token.lastIndex = from;
  let commented = false;
  let inner = false;
  for (let found = token.exec(page); found; found = token.exec(page)) {
    if (found[0] === '<!--') {
      commented = true;
      /** Its own dashes may end it: `<!-->`. */
      token.lastIndex -= 2;
    } else if (found[0] === '-->') commented = inner = false;
    else if (!found[1]) inner = commented;
    else if (inner) inner = false;
    else return found.index;
  }
  return page.length;
};

/**
 * **Every start tag of a page, in order, with its attributes and, for a script, its text.** A scanner and not a parser: it
 * builds no tree, so a tag the parser would move or drop is still listed, and an `<svg>` closed by its parent's end tag is
 * read as still open. It reads comments, raw text, quoted values and an `<svg>`'s own rules as the HTML standard does, which
 * is where a search for `<script` goes wrong.
 */
export const tagsOf = (page: string): Tag[] => {
  const tags: Tag[] = [];
  /** The open elements of an `<svg>` or `<math>`, one list for the page and one for each `<template>` open in it. */
  const levels: Foreign[][] = [[]];
  for (let at = page.indexOf('<'); at !== -1; at = page.indexOf('<', at)) {
    const open = levels.at(-1)!;
    const foreign = open.length > 0 && !open.at(-1)!.html;
    if (page.startsWith('<!--', at)) {
      const comment = match(COMMENT, page, at);
      if (!comment) break;
      at += comment[0].length;
      continue;
    }
    if (open.length > 0 && page.startsWith('<![CDATA[', at)) {
      const end = page.indexOf(']]>', at);
      if (end === -1) break;
      at = end + 3;
      continue;
    }
    const [start, close, written] = match(TAG, page, at) ?? [];
    if (!written) {
      /** `<!doctype`, `<?xml` and `</ ` run to the next `>`; any other `<` is text. */
      const end = /^<[!?/]/.test(page.slice(at, at + 2)) ? page.indexOf('>', at) : at;
      if (end === -1) break;
      at = end + 1;
      continue;
    }
    const attributes = new Map<string, string>();
    let end = at + start!.length;
    let endless = false;
    while (!endless && end < page.length && page[end] !== '>') {
      const [whole, key, double, single, quote, bare] = match(ATTRIBUTE, page, end)!;
      if (key !== undefined && !attributes.has(key.toLowerCase())) attributes.set(key.toLowerCase(), decoded(double ?? single ?? bare ?? ''));
      endless = quote !== undefined;
      end += whole.length;
    }
    /** An unclosed quote, or no `>`: the rest of the page is one tag that never ends. */
    if (page[end] !== '>') break;
    const name = written.toLowerCase();
    const selfClosed = page[end - 1] === '/' && !/=[\t\n\f\r ]*[^\t\n\f\r "'>]*\/$/.test(page.slice(at, end));
    const tag: Tag = { name, attributes, at, inert: levels.length > 1 };
    at = end + 1;

    if (close) {
      const mine = open.findLastIndex((element) => element.name === name);
      if (mine !== -1) open.length = mine;
      else if (name === 'template' && levels.length > 1) levels.pop();
      else if (foreign && (name === 'p' || name === 'br')) while (open.length > 0 && !open.at(-1)!.html) open.pop();
      continue;
    }
    tags.push(tag);

    const leaves = LEAVES.has(name) || (name === 'font' && ['color', 'face', 'size'].some((key) => attributes.has(key)));
    if (foreign && leaves) while (open.length > 0 && !open.at(-1)!.html) open.pop();
    if ((foreign && !leaves) || name === 'svg' || name === 'math') {
      if (selfClosed) {
        if (name === 'script') [tag.text, tag.textAt] = ['', at];
        continue;
      }
      const svg = name === 'svg' || (name !== 'math' && open.at(-1)!.svg);
      const encoding = name === 'annotation-xml' ? attributes.get('encoding')?.toLowerCase() : undefined;
      open.push({ name, svg, html: svg ? HTML_IN_SVG.has(name) : HTML_IN_MATH.has(name) || encoding === 'text/html' || encoding === 'application/xhtml+xml' });
      continue;
    }
    if (name === 'template') levels.push([]);
    if (name === 'plaintext') break;
    if (!RAW.has(name)) continue;
    const stop = name === 'script' ? scriptEnd(page, at) : (match(new RegExp(`</${name}(?=[\\t\\n\\f\\r />])`, 'gi'), page, at)?.index ?? page.length);
    tag.text = page.slice(at, stop);
    tag.textAt = at;
    at = stop;
  }
  return tags;
};

/** Line and column, both from 1, of a place in a file. */
export const placeOf = (text: string, at: number): { line: number; column: number } => {
  const before = text.slice(0, at).split('\n');
  return { line: before.length, column: before.at(-1)!.length + 1 };
};
