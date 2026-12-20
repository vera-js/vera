/**
 * **How @verajs/ssr says what it says** (2026-10-09). Twins of @verajs/shared-utils' `misuse()`
 * and `diagnostic()` DEVELOPMENT output — ssr cannot import the private package, so the shapes are restated here and
 * `tests/ssr-shared-twins.test.mjs` holds the generated strings equal — plus the two server rules:
 * text that came from outside is quoted, and a warning is said once per process per key, never at request rate.
 */
import type { Said } from './types.js';

const sentence = ([what, fix]: Said): string => `${what}${fix ? ` ${fix}` : ''}`;

/** A thrown message: `ssr: <sentence> <fix> (<code>)` — what `misuse('ssr', code, prose)` says in development. */
export const ssrMisuse = (code: string, prose: Said): string => `ssr: ${sentence(prose)} (${code})`;

/** A warning line: `[vera] ssr: <subject> — <sentence> <fix> (<code>)` — `diagnostic('ssr', subject, code, prose)`. */
export const ssrWarning = (subject: string, code: string, prose: Said): string => `[vera] ssr: ${subject} — ${sentence(prose)} (${code})`;

/**
 * **The characters `JSON.stringify` leaves raw that can still change what a quoted line shows**: DEL and the
 * controls after it (U+007F–U+009F; U+009B is a CSI to some terminals, as ESC [ is), the zero-width and directional marks
 * (U+061C, U+200B–U+200F), the line and paragraph separators (U+2028, U+2029, a newline to some readers), the
 * embedding, override and isolate controls (U+202A–U+202E, U+2066–U+2069: U+202E shows `gpj.exe` as `exe.jpg`), the
 * invisible operators (U+2060–U+2064), the byte-order mark (U+FEFF), the characters that render blank or join unseen (the
 * soft hyphen U+00AD, the grapheme joiner U+034F, the Hangul fillers U+115F, U+1160, U+3164 and U+FFA0, the Khmer
 * vowels U+17B4–U+17B5, the Mongolian vowel separator U+180E), and the tags U+E0000–U+E007F, invisible, which can carry
 * a whole hidden string after a visible name. Each is written as `\uXXXX`, as JSON already writes the controls below
 * U+0020, a tag as the two halves of its pair, so a quoted name always shows the characters it holds. Ordinary text,
 * accented, CJK and emoji included, stays as it is. The three combining marks lead the class: after another character
 * a reader (and eslint's no-misleading-character-class) takes the pair as one grapheme; the set matched is the same.
 */
const HIDDEN = /[\u034f\u17b4\u17b5\u007f-\u009f\u00ad\u061c\u115f\u1160\u180e\u200b-\u200f\u2028\u2029\u202a-\u202e\u2060-\u2064\u2066-\u2069\u3164\ufeff\uffa0\u{e0000}-\u{e007f}]/gu;
/** Every UTF-16 unit of the match, so a tag (two units) is written whole. */
const escaped = (c: string): string => {
  let out = '';
  for (let i = 0; i < c.length; i++) out += `\\u${c.charCodeAt(i).toString(16).padStart(4, '0')}`;
  return out;
};

/**
 * **Text from outside — an error's message, a URL, a selector, a name — quoted before it reaches a line.** A server's
 * console is a log pipeline, and that text can be shaped by a request: a newline in it forges a log line, an ESC
 * sequence hides one (log injection — the server's form of the '%s' class). `JSON.stringify` escapes both, and
 * `HIDDEN` (above) what it leaves raw; cut to 80 characters so one value cannot fill the log either.
 */
/**
 * `max` caps the length (80 by default); `Infinity` keeps the whole text for a value worth reading in full — a site
 * owner's own path — which is still ESCAPED: truncation and escaping are separate jobs, and a path is not free of control
 * characters just because its owner wrote it (2026-10-09). The cut is made on the text before it is escaped, so it never
 * splits an escape.
 */
export const quoted = (text: string, max = 80): string =>
  JSON.stringify(text.length > max ? `${text.slice(0, max)}…` : text).replace(HIDDEN, escaped);

/**
 * **Once per process per (code, key).** A server renders per request, so a warning that fires per render floods the log
 * at request rate; every ssr warning names its key (a component tag, with an attribute or an event type where that
 * distinguishes two facts), or an object (a container). Bounded by the number of component classes and their names:
 * the code, not the traffic. The TWIN of @verajs/shared-utils' once-memory (`hasWarned`, then `warnOnce`; ssr cannot import the private package),
 * the same memory shape: `code` or `code key` in a Set, an object key in a WeakMap; tests/ssr-coded-diagnostics holds
 * the two answering alike.
 */
const printed = new Set<string>();
const printedOn = new WeakMap<object, Set<string>>();
export const once = (code: string, key?: string | object): boolean => {
  if (key === undefined || typeof key === 'string') {
    const entry = key === undefined ? code : `${code} ${key}`;
    if (printed.has(entry)) return false;
    printed.add(entry);
    return true;
  }
  const codes = printedOn.get(key);
  if (codes?.has(code)) return false;
  if (codes) codes.add(code);
  else printedOn.set(key, new Set([code]));
  return true;
};

/**
 * **The errors ssr constructs, marked as its own.** A refusal raised inside a render is reported by the render's
 * `ssr-render-threw` beside the component's tag, and quoting it as foreign text would cut its code off: one of ours
 * is already formatted, its outside text already quoted, so it is carried as it is. Anything else is the app's —
 * quoted. A set of instances, never a shape test: a message can imitate ours, an identity cannot.
 */
const ours = new WeakSet<object>();
export const own = <E extends Error>(error: E): E => {
  ours.add(error);
  return error;
};
export const isOwn = (error: unknown): boolean => typeof error === 'object' && error !== null && ours.has(error);
