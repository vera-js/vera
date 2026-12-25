/**
 * **Which sign a typed one becomes**: the line up to the caret and the text's language in, a replacement out. Pure, and it knows no code or address:
 * `isLiteral` is asked for those.
 */
import { lineAt } from '../markdown-editor/lines.js';

/** The quotes around words, and those of a quote in a quote. A space in one is written with it. */
export type TypographyQuotes = readonly [open: string, close: string, innerOpen: string, innerClose: string];
/** Which signs `typography()` puts for what is typed. */
export type TypographyOptions = {
  /** In place of the language's own; false leaves `"` and `'` as they are, but for an apostrophe inside a word. */
  quotes?: TypographyQuotes | false | undefined;
  /** What `'` becomes in a word. Default: `’`. */
  apostrophe?: string | false | undefined;
  /** What `--` and `---` become. Default: `–` and `—`. */
  dashes?: readonly [two: string, three: string] | false | undefined;
  /** What `...` becomes. Default: `…`. */
  ellipsis?: string | false | undefined;
  /** More of the page's own, by what is typed: `{ '->': '→', '(c)': '©' }`. The longest wins, and any wins over the rules above. */
  replace?: Readonly<Record<string, string>> | undefined;
};
/** A sign that was written for others, while nothing but typing came after it: its place in the line, and what was typed for it. */
type Made = { at: number; to: number; typed: string };
/** From `at` in the line to the caret stands `insert`, for the characters `typed`. The two are one where they are to stay. */
type Sign = { at: number; typed: string; insert: string };

/** U+202F, a narrow space no line breaks at. */
const THIN = '\u202F';
/**
 * By language, or language and region, which wins. One that is not here has the English ones. From Unicode's locale data (CLDR, delimiters.json), but as print
 * has them for Swiss languages, Danish and Arabic, for es-ES (as the Spanish academy advises), and for a quote in a quote in French, Bulgarian and Lithuanian.
 */
const QUOTES: readonly (readonly [languages: string, quotes: TypographyQuotes | false])[] = [
  ['de cs sk sl is bg et hr lb lt mk', ['„', '“', '‚', '‘']],
  ['de-CH de-LI fr-CH it-CH rm fa hy', ['«', '»', '‹', '›']],
  ['fr', [`«${THIN}`, `${THIN}»`, '“', '”']],
  ['ca eu it pt-PT es-ES el ar', ['«', '»', '“', '”']],
  ['no nb nn', ['«', '»', '‘', '’']],
  ['sv fi da', ['”', '”', '’', '’']],
  ['pl ro', ['„', '”', '«', '»']],
  ['sr', ['„', '”', '’', '’']],
  ['bs', ['„', '”', '‘', '’']],
  ['ka', ['„', '“', '«', '»']],
  ['hu', ['„', '”', '»', '«']],
  ['ru uk be', ['«', '»', '„', '“']],
  /** In Hebrew the two signs are also letters' marks, as in צה"ל; Chinese and Japanese have brackets of their own on their keyboards. */
  ['he yi zh ja', false],
];
const ENGLISH: TypographyQuotes = ['“', '”', '‘', '’'];

const quotesOf = (language: string): TypographyQuotes | false => {
  const { language: base, region } = new Intl.Locale(language);
  for (const tag of [`${base}-${region}`, base]) for (const [languages, quotes] of QUOTES) if (languages.split(' ').includes(tag)) return quotes;
  return ENGLISH;
};

/** What a quote opens after, beside the start of the words. */
const OPENS_AFTER = /[\s\p{Ps}\p{Pd}|¿¡]$/u;
/** The signs of a look and tags: a quote is read by what stands before them. */
const LOOKS = /(?:[*_~]|<[^<>]*>)+$/;
/** The most that is read before a quote for what it stands after. */
const NEAR = 200;

/** Whether a quote was opened in the line and not closed. */
const isOpen = (before: string, open: string, close: string): boolean => {
  const [first, last] = [open.trim(), close.trim()];
  return first === last ? before.split(first).length % 2 === 0 : before.lastIndexOf(first) > before.lastIndexOf(last);
};

/** What the line's end becomes, or null: it stays as it is. */
export const signAt = (line: string, made: Made | null, language = 'en', options: TypographyOptions = {}): Sign | null => {
  /** The line with the last sign as it was typed, and from it on. */
  const typed = made === null ? line : line.slice(0, made.at) + made.typed + line.slice(made.to);
  const since = made === null ? '' : typed.slice(made.at);
  /** The last `size` characters as typed, as one sign; the whole of the last one where it begins inside it. */
  const over = (size: number, insert: string): Sign | null => {
    const start = typed.length - size;
    if (typed[start - 1] === '\\') return null;
    if (made === null || start <= made.at) return { at: start, typed: typed.slice(start), insert };
    if (start < made.at + made.typed.length) return { at: made.at, typed: since, insert: typed.slice(made.at, start) + insert };
    return { at: start + line.length - typed.length, typed: typed.slice(start), insert };
  };

  const own = Object.entries(options.replace ?? {}).filter(([key]) => key !== '' && typed.endsWith(key));
  if (own.length > 0) {
    const [key, insert] = own.reduce((a, b) => (b[0].length > a[0].length ? b : a));
    return over(key.length, insert);
  }

  const asian = /^(?:zh|ja)\b/.test(language);
  const { dashes = asian ? false : ['–', '—'], ellipsis = asian ? false : '…', quotes = quotesOf(language), apostrophe = quotes === false && options.quotes !== false ? false : '’' } = options;
  const last = line.slice(-1);
  const wordsOf = (text: string): number => lineAt(text, 0).words;

  if (ellipsis !== false && /(?:^|[^.])\.{3}$/.test(typed)) return over(3, ellipsis);
  if (dashes !== false) {
    const [run] = /-*$/.exec(typed)!;
    /** Alone in its line, or among a table's `|---|`, it is Markdown's; `<--` is an arrow. */
    if ((run.length === 2 || run.length === 3) && !/^[-|:\s]*$/.test(typed.slice(wordsOf(typed))) && !typed.endsWith(`<${run}`)) return over(run.length, dashes[run.length - 2]!);
    /** A longer run is a drawn line, `-->` an arrow, and ` --name` an option of a program: the dashes come back. */
    if (/^-{2,3}[->]$/.test(since) || (/^--[a-z]$/.test(since) && /(?:^|\s)$/.test(line.slice(0, made!.at)))) return over(since.length, since);
  }

  const [open, close, innerOpen, innerClose] = quotes === false ? ['', '', '', ''] : quotes;
  /** Whether a quote after `before` opens: `“Wait—` is waiting for its end. */
  const opensAfter = (before: string, start: string, end: string): boolean => {
    const near = before.slice(wordsOf(before)).slice(-NEAR).replace(LOOKS, '');
    if (near === '' || [open, innerOpen].some((sign) => sign !== '' && near.endsWith(sign))) return true;
    return OPENS_AFTER.test(near) && !(/\p{Pd}$/u.test(near) && start !== '' && isOpen(before, start, end));
  };

  /** What comes after a quote can say that it was another sign. */
  const late = (insert: string): Sign | null => (insert === line.slice(made!.at) ? null : over(since.length, insert));
  if (/^["']./.test(since)) {
    const before = line.slice(0, made!.at);
    const opened = opensAfter(before, ...((since[0] === '"' ? [open, close] : [innerOpen, innerClose]) as [string, string]));
    if (apostrophe !== false) {
      /** `’90s`, `’n’`, and the Dutch `’s avonds` and `’t`. */
      if (opened && /^'(?:\d\d|n'|[nst][\s-])$/i.test(since)) return late(since.replaceAll("'", apostrophe));
      /** One that closed a quote in a quote, with a letter after it: `‚so geht’s‘`; and `1990’s`, but not `6'x`. */
      if (!opened && (/\d$/.test(before) ? /^'s$/ : /^'\p{L}$/u).test(since)) return late(apostrophe + since.slice(1));
    }
    if (quotes !== false && opened) {
      /** A year in full is quoted: `‘1984’`. */
      if (/^'\d{3}$/.test(since)) return late(innerOpen + since.slice(1));
      /** The space is there already. */
      const sign = since[0] === '"' ? open : innerOpen;
      if (/^["'] $/.test(since) && /\s$/.test(sign)) return late(sign);
    }
  }

  if (last !== '"' && last !== "'") return null;
  const before = line.slice(0, -1);
  const [start, end] = last === '"' ? [open, close] : [innerOpen, innerClose];
  const waits = quotes !== false && isOpen(before, start, end);
  /** `« Bonjour "`: the space before the closing one is the sign's own. */
  if (waits && / $/.test(before) && /^\s/.test(end)) return over(2, end);
  if (opensAfter(before, start, end)) return quotes === false ? null : over(1, start);
  /** Feet and inches: `6' 2"`. */
  if (/\d$/.test(before) && !waits) return over(1, last);
  /** With no quotes it may be one: a letter after it says that it was an apostrophe. */
  if (quotes === false) return over(1, last);
  if (last === '"') return over(1, end);
  return waits && end !== apostrophe ? over(1, end) : apostrophe === false ? null : over(1, apostrophe);
};
