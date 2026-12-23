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
  /** A script's (or another raw text element's) text, and where it starts. */
  text?: string;
  textAt?: number;
};

/** Elements whose content is text up to their own end tag. `noscript` is one wherever scripts run. */
const RAW = new Set(['script', 'style', 'textarea', 'title', 'xmp', 'iframe', 'noembed', 'noframes', 'noscript']);
const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const ATTRIBUTE = /[\t\n\f\r /]*(?:([^\t\n\f\r />][^\t\n\f\r />=]*)(?:[\t\n\f\r ]*=[\t\n\f\r ]*(?:"([^"]*)"|'([^']*)'|([^\t\n\f\r >]+)))?)?/y;

/** The references an address or a name is written with; any other is left as it stands. */
const decoded = (value: string): string =>
  value.replace(/&(?:#x([\da-f]+)|#(\d+)|(amp|lt|gt|quot|apos));/gi, (whole, hex?: string, decimal?: string, name?: string) => {
    if (name) return NAMED[name.toLowerCase()]!;
    const code = hex ? parseInt(hex, 16) : Number(decimal);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });

/**
 * **Every start tag of a page, in order, with its attributes and, for a script, its text.** A scanner and not a parser: it
 * builds no tree, so a tag the parser would move or drop is still listed. It reads comments, raw text and quoted values as
 * the HTML standard does, which is where a search for `<script` goes wrong.
 */
export const tagsOf = (page: string): Tag[] => {
  const tags: Tag[] = [];
  let templates = 0;
  for (let at = page.indexOf('<'); at !== -1; at = page.indexOf('<', at)) {
    if (page.startsWith('<!--', at)) {
      /** `<!-->` and `<!--->` are whole comments. */
      const end = /^<!--(?:-?>|[^]*?--!?>)/.exec(page.slice(at));
      if (!end) break;
      at += end[0].length;
      continue;
    }
    const [, close, name] = /^<(\/?)([a-z][^\t\n\f\r />]*)/i.exec(page.slice(at, at + 256)) ?? [];
    if (!name) {
      /** `<!doctype`, `<?xml` and `</ ` run to the next `>`; any other `<` is text. */
      const end = /^<[!?/]/.test(page.slice(at, at + 2)) ? page.indexOf('>', at) : at;
      if (end === -1) break;
      at = end + 1;
      continue;
    }
    const attributes = new Map<string, string>();
    let end = at + 1 + close!.length + name.length;
    while (end < page.length && page[end] !== '>') {
      ATTRIBUTE.lastIndex = end;
      const [whole, key, double, single, bare] = ATTRIBUTE.exec(page)!;
      if (key !== undefined && !attributes.has(key.toLowerCase())) attributes.set(key.toLowerCase(), decoded(double ?? single ?? bare ?? ''));
      /** An unclosed quote: the rest of the page is one tag that never ends. */
      if (whole === '') break;
      end += whole.length;
    }
    if (page[end] !== '>') break;
    const lower = name.toLowerCase();
    const tag: Tag = { name: lower, attributes, at, inert: templates > 0 };
    at = end + 1;
    if (close) {
      if (lower === 'template' && templates > 0) templates--;
      continue;
    }
    tags.push(tag);
    if (lower === 'template') templates++;
    if (!RAW.has(lower)) continue;
    const rest = new RegExp(`</${lower}(?=[\\t\\n\\f\\r />])`, 'gi');
    rest.lastIndex = at;
    const stop = rest.exec(page)?.index ?? page.length;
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
