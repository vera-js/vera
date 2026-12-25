/**
 * Escaping at the render boundary, and the elements that must not be escaped at all.
 *
 * One place decides what becomes a character reference, because escaping in two places
 * double-escapes and escaping in none is an injection. `<style>` and `<script>` hold **raw text**: a
 * browser does not decode a character reference inside them, so escaping there does not protect
 * anything and does corrupt the content — a `static styles` with `.a > .b` shipped a broken
 * stylesheet until that was understood. `<textarea>` and `<title>` hold text too, but RCDATA: a
 * reference IS decoded there, so escaping is exactly right — and writing them raw let a value close
 * the element (see `TextShim.markup`).
 */

const NEEDS_ESCAPE = /[&<>"'\r]/;

const ESCAPE = /[&<>"'\r]/g;

/**
 * Escaping is the hottest thing in a large render, and most values have nothing to escape.
 *
 * Asking first is worth it: 200 escapes of ordinary text measured 9.60 µs going straight to
 * `replace` against 3.03 µs testing first — and text that *does* need escaping came out slightly
 * ahead too (21.73 vs 20.03), because a global `replace` sets up more than a single `test` does. On
 * a 100-row table of clean data that is a quarter of the whole render.
 */

/**
 * **Carriage return is here for correctness, not for safety.**
 *
 * The HTML input-stream preprocessor rewrites CR and CRLF to a single LF *before* tokenization, so a
 * raw `\r` written into markup does not survive being parsed — the server renders `a\r\nb` and the
 * client reads back `a\nb`. Nothing is injected and nothing looks wrong; the two sides simply hold
 * different strings, which is a hydration mismatch on every render of anything carrying a Windows
 * newline: a `<textarea>` value, a CSV cell, a string from an HTTP payload.
 *
 * Character references are resolved *after* preprocessing, so `&#13;` does survive. **Verified in
 * Chromium, Firefox and WebKit**, all three identical: raw CRLF parses to `[97, 10, 98]` and
 * `a&#13;\nb` parses to `[97, 13, 10, 98]`, in text and in attribute values alike.
 *
 * **NUL is the other character the preprocessor rewrites, and it is not fixable here.** A raw NUL is
 * dropped in text and becomes U+FFFD in an attribute, and `&#0;` is a parse error that also becomes
 * U+FFFD — there is no spelling that round-trips, so a string containing NUL cannot be server
 * rendered faithfully by anyone. It is listed as a limitation in the README rather than silently
 * transformed here, because turning it into U+FFFD would make the markup lie about what the
 * component rendered without making the two sides agree.
 *
 * Precomputed, because building `'&#' + c.charCodeAt(0) + ';'` per character is the slow half.
 */
const ESCAPED: Readonly<Record<string, string>> = { '&': '&#38;', '<': '&#60;', '>': '&#62;', '"': '&#34;', "'": '&#39;', '\r': '&#13;' };

export const escapeHtml = (value: unknown): string => {
  /**
   * `` `${value}` `` rather than `String(value)`: identical for everything except a **symbol**,
   * which `String` special-cases into its description while every DOM conversion on the client
   * throws. Serving `Symbol(s)` into markup the client cannot reproduce is the leniency this
   * package's README warns about — it does not make anything work, it moves the failure across the
   * boundary and strips the context.
   */
  const text = typeof value === 'string' ? value : `${value}`;
  return NEEDS_ESCAPE.test(text) ? text.replace(ESCAPE, (character) => ESCAPED[character]) : text;
};

/**
 * Neutralize a `</style>` sequence inside CSS text.
 *
 * `<style>` is a raw-text element: its content is not HTML, so `escapeHtml` cannot be used here —
 * it would turn every `>` in a selector into `&#62;` and break the stylesheet. The only sequence
 * that matters is the end tag, because it is the one thing the HTML tokenizer looks for while
 * inside the element. A value interpolated into `css` and carrying `</style>` therefore closes the
 * element and everything after it parses as markup.
 *
 * `<\/style` is valid CSS — a backslash escape is legal in identifiers and strings, and renders
 * identically — while the tokenizer no longer matches an end tag. Applied here, at the render
 * boundary, rather than in `css` itself: escaping at the source would corrupt the constructed
 * stylesheet path, which is the double-escaping principle #8 warns about. It also catches a
 * sequence assembled across several interpolations, which source-side escaping cannot see.
 *
 * **Deliberately duplicated** in `@verajs/styles` (`escapeStyleText` there is the same three
 * lines). It cannot be shared: the obvious home is `@verajs/shared-utils`, which is private and
 * inlined at build time, and `@verajs/ssr` publishes its `src` with **no dependencies at all** — an
 * import of a package that is never published would break the published tarball. Two copies of a
 * security rule is a real risk, so `tests/ssr-escaping.test.mjs` asserts the two agree on the
 * payloads that matter rather than trusting they will be edited together.
 */
export const escapeStyleText = (value: unknown): string => `${value}`.replace(/<\/(style)/gi, '<\\/$1');

/**
 * The same neutralization, for whichever RAWTEXT element the value landed in.
 *
 * `<style>` and `<script>` are the only two: a browser does not decode a character reference inside
 * either, so escaping their content protects nothing and corrupts it. Interpolating `.a > .b` into a
 * stylesheet produced `.a &#62; .b` — a selector matching nothing — while the client, which sets
 * text through the DOM and never re-parses, rendered it correctly. Every interpolated stylesheet was
 * broken on the server and right in the browser.
 *
 * Writing raw means the element's own end tag has to come out of the value instead, or it closes the
 * element and everything after it parses as markup. `<\/style` is valid CSS and `<\/script` is the
 * canonical form in JavaScript; both render identically and neither is seen by the tokenizer. Only
 * the end tag matters, because it is the only sequence the tokenizer looks for while inside.
 *
 * `<title>` and `<textarea>` are **RCDATA** — references *are* decoded there — so they keep ordinary
 * escaping, which is also what the client produces for them.
 */
const RAW_TEXT_CLOSERS: Partial<Record<string, RegExp>> = { style: /<\/(style)/gi, script: /<\/(script)/gi };

/**
 * **The raw-slot name of a hole in a comment inside a held text element** (`inHeldText`, `serializer.ts`): written as
 * text, and every `-` as `&#45;` too. In the reading where the element's content is markup, a value's dashes would meet
 * the statics' `>` and END the comment (`--` + `>`, `-` + `->`, `<!` + `--` opening one instead), leaving the following
 * statics markup the scan still reads as comment text. A comment decodes no reference, so `&#45;` closes nothing in
 * that reading. In the other, the text reading, a `<title>` or `<textarea>` (RCDATA) decodes it back to `-`, as the
 * client shows it; a `<style>` (RAWTEXT) shows `&#45;` literally, as it already shows `&#60;`, until hydration writes
 * the value — the over-escaped side, on purpose.
 */
export const HELD_COMMENT = '--';

export const escapeRawText = (value: unknown, tag: string): string => {
  /**
   * A JSON data block's value (`dataBlock`, `serializer.ts`): `<` as `\u003c`, lossless in JSON — it ends no element
   * and opens no escaped-script state (`<!--<script>` in a script's text swallows the rest of the page: BROWSER-LEDGER).
   */
  if (tag === 'json') return `${value}`.replace(/</g, '\\u003c');
  const closer = RAW_TEXT_CLOSERS[tag];
  if (closer) return `${value}`.replace(closer, '<\\/$1');
  /** Asked last, so a style, script or JSON value takes exactly the path it took before `HELD_COMMENT` existed. */
  return tag === HELD_COMMENT ? escapeHtml(value).replace(/-/g, '&#45;') : escapeHtml(value);
};

/**
 * Elements whose content is text rather than markup. Setting `textContent` on one of these stores
 * the text as written: inside `<style>` or `<script>` a character reference is **not** decoded, so
 * escaping there does not protect anything and does corrupt the content.
 */
/**
 * Elements a parser reads the children of as text.
 *
 * `iframe` and `noscript` were absent, so this DOM built a tree no browser builds:
 * `<noscript><img src="x"></noscript>` parsed to an element here and `querySelectorAll('noscript img')`
 * answered **1** where every engine answers 0, because the content is a text node.
 *
 * Measured across Chromium, Firefox and WebKit rather than read off a spec — and jsdom is not the
 * oracle for this one. It parses with scripting *disabled*, so it agrees with the old list about
 * `noscript` and all three real engines disagree with both.
 */
export const RAW_TEXT_ELEMENTS = new Set(['style', 'script', 'textarea', 'title', 'iframe', 'noscript']);
/** The raw-text elements whose text IS decoded — RCDATA. The rest mean their bytes. */
export const RCDATA_ELEMENTS = new Set(['textarea', 'title']);

/**
 * **A parsed value starts by normalizing line breaks.** The input stream turns every CRLF and lone CR into LF before a
 * token exists, so `a\r\nb` is `"a\nb"` as text, as an attribute value, as comment data and as raw text alike — while a
 * REFERENCE to CR (`&#13;`) is decoded after that and stays a CR. So this runs on bytes, before any decoding.
 */
export const normalizeNewlines = (raw: string): string => (raw.includes('\r') ? raw.replace(/\r\n?/g, '\n') : raw);

/**
 * **A NUL in a tag name, an attribute name or an attribute value reads as U+FFFD** (2026-11-23), as the tokenizer's
 * states for each read it, so `<p id="a\0b">` is found by `getElementById('a\uFFFDb')` here as in the engines, and
 * `<p a\0b="1">` is an attribute `a\uFFFDb` where `setAttribute` refused the NUL and failed the parse. Raw bytes, before
 * decoding: a reference to NUL is the decoder's (`decodeCodePoint`). Names and attribute values only: a parsed element
 * serves the bytes of the tags it came from, so what the page receives is unchanged, where a text node serializes its
 * own data and a replaced NUL there would decline the whole chunk's parse.
 */
export const tokenNul = (raw: string): string => (raw.includes('\0') ? raw.replaceAll('\0', '\ufffd') : raw);

/** Both bounds escaped: every code unit past ASCII, an astral character's two surrogates included. */
const NON_ASCII = /[\x80-\uffff]/;
const lowerRun = (run: string): string => run.toLowerCase();
const upperRun = (run: string): string => run.toUpperCase();
/**
 * **HTML folds case by ASCII only**: the tokenizer, `createElement`, attribute names, `tagName`, enumerated values and a
 * selector's `i` flag fold A–Z and nothing else, in every engine. `toLowerCase` folds more: the Kelvin sign (U+212A)
 * becomes `k`, so a name the browser keeps apart from `key` collapsed into it, and `İ` (U+0130) becomes two code units,
 * so an index found in a lowered copy pointed past the real one (a textarea's value ran on to the end of the page).
 * `toUpperCase` turns `ß` into `SS`. A string with nothing outside ASCII folds exactly with the native call, so only a
 * string that has something outside it pays for the run-by-run replace. And a string the native call leaves unchanged
 * holds no letter to fold, so it is answered before the non-ASCII test: names arrive already lowercase, and the test on
 * every one cost a page of 100 components 4% per render (medians of 8 fresh processes; with the early answer, the
 * page renders in the time it took before the folds were ASCII-only).
 */
export const asciiLower = (text: string): string => {
  const lower = text.toLowerCase();
  return lower === text || !NON_ASCII.test(text) ? lower : text.replace(/[A-Z]+/g, lowerRun);
};
export const asciiUpper = (text: string): string => {
  const upper = text.toUpperCase();
  return upper === text || !NON_ASCII.test(text) ? upper : text.replace(/[a-z]+/g, upperRun);
};

/**
 * **The line feed a parser takes.** Right after a `<pre>`, `<listing>` or `<textarea>` start tag the HTML parser drops
 * ONE line feed: a raw LF, a CR or CRLF (the input stream normalizes both to LF first), or a reference to one
 * (`&#10;`, `&#xA;`, `&NewLine;`). So content that BEGINS with a line feed loses it on the way in. The platform's own
 * serialization does not guard against that — Chromium, Firefox, WebKit and jsdom all serialize a `<pre>` whose text is
 * `"\nabc"` as `<pre>\nabc</pre>`, which parses back as `"abc"` (measured 2026-10-06) — so a server that writes what
 * the platform writes ships content the client never had. Whatever this package writes for such an element puts one
 * extra line feed in front of content that starts with one, for the parser to take.
 */
export const NEWLINE_TAKERS = new Set(['pre', 'listing', 'textarea']);
/** A numeric reference may omit its `;`, a named one may not — and `&#100;` is not `&#10` followed by `0`. */
const LEADING_NEWLINE = /\r\n?|\n|&(?:#0*10(?![0-9]);?|#[xX]0*[aA](?![0-9a-fA-F]);?|NewLine;)/y;
/** How many characters at `at` form the line feed a parser takes there — `0` when it would take none. */
export const leadingNewline = (text: string, at: number): number => {
  const code = text.charCodeAt(at);
  /** The characters themselves answer without the pattern; only a `&` can be a reference to one. */
  if (code === 10) return 1;
  if (code === 13) return text.charCodeAt(at + 1) === 10 ? 2 : 1;
  if (code !== 38) return 0;
  LEADING_NEWLINE.lastIndex = at;
  return LEADING_NEWLINE.exec(text)?.[0].length ?? 0;
};

/** The directives' marker, never namespaced (`@verajs/directives`, which this package does not import): see `cover.ts`. */
export const UNTRUSTED = 'data-vd-untrusted';

/**
 * Elements that have no end tag. Writing one is not merely redundant — a parser reads `</br>` as
 * *another* `<br>`, so `appendChild(createElement('br'))` served `<br></br>` and rendered two line
 * breaks where the client has one. The same content assigned as a markup string was already correct,
 * so the two paths disagreed with each other as well as with the browser.
 */
export const VOID_ELEMENTS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

/**
 * **A URL a browser reads as `javascript:`** — the twin of `SCRIPT_URL` in `@verajs/shared-utils`,
 * which this package cannot import (it publishes its `src` with no dependencies). Matched the way the
 * URL Standard's parser reads a scheme: leading C0 controls and spaces stripped, ASCII tab, LF and CR
 * removed anywhere, case-insensitive. A bound value that parses this way is code arriving as data, so
 * the client refuses it — and a server that emitted it would serve the very link the client refuses,
 * and a working exploit to anyone who never hydrates. `tests/url-sinks.test.mjs` drives both homes
 * against one stated spec.
 */
// eslint-disable-next-line no-control-regex
export const SCRIPT_URL = /^[\u0000- ]*j[\t\n\r]*a[\t\n\r]*v[\t\n\r]*a[\t\n\r]*s[\t\n\r]*c[\t\n\r]*r[\t\n\r]*i[\t\n\r]*p[\t\n\r]*t[\t\n\r]*:/i;

/**
 * The names whose bound value is checked for `javascript:` — captured: checked from the start (where a browser
 * navigates); not captured: an SVG animation's values, checked item by item. The twin of `URL_SINK` there.
 */
export const URL_SINK = /^(?:(href|src|action|formaction|xlink:href|data)|to|from|by|values)$/i;

/** `SCRIPT_URL` at the start of any `;`-separated item — an animation's `values` list — the twin of `SCRIPT_URL_ITEM` there. */
// eslint-disable-next-line no-control-regex
export const SCRIPT_URL_ITEM = /(?:^|;)[\u0000- ]*j[\t\n\r]*a[\t\n\r]*v[\t\n\r]*a[\t\n\r]*s[\t\n\r]*c[\t\n\r]*r[\t\n\r]*i[\t\n\r]*p[\t\n\r]*t[\t\n\r]*:/i;

/**
 * A raw-text element's composed text, unable to end its element: the twin of shared-utils' `closedRawText`, held
 * equal by a test (the renderer writes a style's or JSON block's text with it; the compiled statics here, below).
 */
export const closedRawText = (text: string, json: boolean) =>
  json ? text.replace(/</g, '\\u003c') : text.replace(/<\/(style)/gi, '<\\/$1');

/** A bound inline event-handler attribute runs its value as code — the twin of `INLINE_HANDLER` there. */
export const INLINE_HANDLER = /^on./i;

/**
 * A `<meta>`'s instruction, never bound — the twin of `refusedMeta` in `@verajs/shared-utils`: a bound `http-equiv`,
 * and a bound `content` on a `<meta>` whose tag has an `http-equiv` (a refresh navigates with no click).
 */
export const refusedMeta = (name: string, equiv: boolean): boolean => {
  const lower = name.toLowerCase();
  return lower === 'http-equiv' || lower === 'httpequiv' || (equiv && lower === 'content');
};

/** A script `type` that names a JSON data block — the twin of `JSON_BLOCK` in `@verajs/shared-utils`. */
export const JSON_BLOCK = /json\s*$/i;

/**
 * Whether a script START TAG, as written, opens a JSON data block — the twin of `dataBlock` in `@verajs/shared-utils`
 * (held equal by `tests/script-data-blocks.test.mjs`): the first `type`, read in attribute order, holding no `&` and
 * ending in `json`. The only script a bound value may enter on the server (`ssr-script-hole`). Its name compare keeps the
 * twin's native `toLowerCase`, not the ASCII fold the rest of this server uses: compared with `type`, the two answer
 * alike, since no character outside ASCII lowercases to anything holding `t`, `y`, `p` or `e` (every code point checked).
 * Names are read as the parser reads them, a quote or a leading `=` included (see the twin).
 */
export const dataBlock = (openTag: string) => {
  for (const [, name, double, single, bare] of openTag.slice(7).matchAll(/[\t\n\f\r /]*([^\t\n\f\r />][^\t\n\f\r />=]*)(?:[\t\n\f\r ]*=[\t\n\f\r ]*(?:"([^"]*)"|'([^']*)'|([^\t\n\f\r >]*)))?/g))
    if (name!.toLowerCase() === 'type') {
      const type = double ?? single ?? bare ?? '';
      return !type.includes('&') && JSON_BLOCK.test(type);
    }
  return false;
};

/**
 * The written form nearly every data block has, `<script type="…">` with nothing else in the tag and no `"` in the type,
 * answered directly — `dataBlock`'s own answer for that shape (its first attribute is that `type`), without its match,
 * which was a tenth of what 0.3.2's compile cost over 0.3.0's (2026-11-20). `undefined` for any other shape, which
 * `dataBlock` reads. Kept beside `dataBlock`, not in it: `dataBlock` stays the exact twin of the client's.
 */
export const writtenDataBlock = (tag: string): boolean | undefined => {
  if (!tag.startsWith('<script type="') || !tag.endsWith('">') || tag.indexOf('"', 14) !== tag.length - 2) return undefined;
  const type = tag.slice(14, -2);
  return !type.includes('&') && JSON_BLOCK.test(type);
};

/**
 * **The server's one question of a script start tag: does it open a JSON data block?** `writtenDataBlock` for the
 * written form, `dataBlock` for every other shape: the same answer as `dataBlock` alone, without its match on the shape
 * nearly every block has. Asked by `compile` (a script hole is served only in a data block) and by the tokenizer (a data
 * block in bound markup keeps its type).
 */
export const opensDataBlock = (tag: string): boolean => writtenDataBlock(tag) ?? dataBlock(tag);

/**
 * The character references that can spell part of a scheme, decoded — enough to give the verdict a
 * browser gives on an attribute's static text, without a full entity table. Numeric references (with
 * or without their `;`) and the three named ones that are scheme-relevant (`&colon;`, `&Tab;`,
 * `&NewLine;`); every other named reference decodes to a character that cannot be part of
 * `javascript:`, so leaving it encoded gives the same verdict.
 */
/**
 * The C1 numbers a parser reads as Windows-1252: `&#128;` is `€`, not U+0080. The HTML standard's table, by
 * offset from 0x80; the five holes (0x81, 0x8D, 0x8F, 0x90, 0x9D) keep their own code point.
 */
const C1 = [0x20ac, 0x81, 0x201a, 0x192, 0x201e, 0x2026, 0x2020, 0x2021, 0x2c6, 0x2030, 0x160, 0x2039, 0x152, 0x8d, 0x17d, 0x8f, 0x90, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x2dc, 0x2122, 0x161, 0x203a, 0x153, 0x9d, 0x17e, 0x178];
/**
 * **A numeric reference's character, exactly as a parser decodes it** — the one decoder every reader here uses: NUL, a
 * surrogate or an out-of-range value is U+FFFD, and 0x80–0x9F map through `C1`. `String.fromCodePoint` THROWS past
 * U+10FFFF, so the copies that called it directly took a whole render down on `&#1114112;` in markup.
 */
export const decodeCodePoint = (code: number): string =>
  code === 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff) || Number.isNaN(code)
    ? '\ufffd'
    : code >= 0x80 && code <= 0x9f
      ? String.fromCharCode(C1[code - 0x80])
      : String.fromCodePoint(code);

export const decodeSchemeReferences = (text: string): string =>
  text.replace(/&(?:#(\d+)|#[xX]([0-9a-fA-F]+)|(colon|Tab|NewLine));?/g, (whole: string, decimal?: string, hex?: string, name?: string) =>
    decimal !== undefined || hex !== undefined
      ? /** One of the two matched, so `decimal ?? hex` is a string: the `!` restates what the test proved. */
        decodeCodePoint(parseInt((decimal ?? hex)!, decimal !== undefined ? 10 : 16))
      : name === 'colon' ? ':' : name === 'Tab' ? '\t' : name === 'NewLine' ? '\n' : whole
  );

/**
 * Where a comment opened at `open` (the index of its `<!--`) ends, as the HTML tokenizer reads it: at `-->`, at
 * `--!>`, or ABRUPTLY at `<!-->` and `<!--->`. Answers the index just past it, or `-1` when it runs to the end of the
 * input — one number, never an allocation, since the component scan asks it for every comment of every render.
 *
 * Knowing only `-->` read `<p><!-->${value}</p>` as a comment swallowing the value, which the browser renders. The
 * scanners that read a whole string ask this rule (the DOM's parser); the template tokenizer (`tokenizer.ts`) streams
 * statics one at a time, since a comment can span a hole, and holds a twin of it, as the client's scanner does.
 * `tests/comment-end-twins.test.mjs` feeds this and the tokenizer the same comment texts and holds them equal.
 *
 * @param markup
 * @param open
 * @returns The index past the comment, or `-1`. The declared `number` is what makes a caller still reading the old
 *   `[dataEnd, end]` shape a compile error; `server-content.test.mjs` also pins every comment shape before a script.
 */
export const commentEnd = (markup: string, open: number): number => {
  const start = open + 4;
  if (markup[start] === '>') return start + 1;
  if (markup[start] === '-' && markup[start + 1] === '>') return start + 2;
  /** `indexOf` for the `--`, then the one or two characters after it: a regex here cost the component scan about 1%. */
  for (let at = markup.indexOf('--', start); at !== -1; at = markup.indexOf('--', at + 1)) {
    if (markup[at + 2] === '>') return at + 3;
    if (markup[at + 2] === '!' && markup[at + 3] === '>') return at + 4;
  }
  return -1;
};
/**
 * Where a comment's TEXT stops, given the end `commentEnd` answered: before `-->`/`--!>`, or at once when abrupt.
 *
 * @param markup
 * @param open
 * @param end
 */
export const commentDataEnd = (markup: string, open: number, end: number): number => (end - open <= 6 ? open + 4 : markup[end - 2] === '!' ? end - 4 : end - 3);

/**
 * **What a thrown value says, whatever was thrown — and it never throws itself.** JavaScript can throw anything, and
 * the value comes from component code: `null`, `undefined`, an object with no prototype (`String()` finds no
 * `toString`), one whose `toString` or `message` getter throws, a Proxy whose every trap throws. A message built from
 * `(error as Error).message` crashed on the first two, and a careless formatter crashes on the rest — either way the
 * real failure was replaced by an unrelated TypeError from inside the framework. So anything that cannot be read
 * becomes a fixed phrase; `Object.prototype.toString` is no fallback, since it reads `Symbol.toStringTag` through a
 * Proxy's trap too.
 *
 * **A deliberate duplicate of `thrownMessage` in `packages/shared-utils/src/utils.ts` — fix both copies.** This package
 * is compiled per file with no bundling, so it cannot import that private, unpublished package at run time;
 * `tests/thrown-message-copies.test.mjs` runs one table of thrown values against both, so they cannot drift.
 */
export const thrownMessage = (error: unknown): string => {
  try {
    if (error instanceof Error) return String(error.message);
    const message = (error as { message?: unknown } | null)?.message;
    return typeof message === 'string' ? message : String(error);
  } catch {
    return '[unprintable value thrown]';
  }
};

/**
 * **A CSS escape**, as a pattern's source: hex digits with the one whitespace after them, or any one character but a line break.
 * Its digits are taken in one way only: six, or fewer where no digit follows. A digit is also a letter of a name, so any other
 * reading would leave each escape several ways to end.
 */
export const CSS_ESCAPE = String.raw`\\(?:(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{1,5}(?![0-9a-fA-F]))(?:\r\n|[ \t\n\r\f])?|[^\n\r\f0-9a-fA-F])`;
/** What a CSS string holds, as a pattern's source: an escape, an escaped line break (CR LF is one), or any character but its quote, a `\` and a line break. */
export const cssStringOf = (quote: string): string => String.raw`(?:[^${quote}\\\n\r\f]|${CSS_ESCAPE}|\\(?:\r\n|[\n\r\f]))*`;
