/**
 * **What a name becomes when there is no picture: its initials and its hue, both pure**, so a server and a browser
 * write the same markup for the same name.
 */

/** How many hues a name can land on: 30 degrees apart, as far as a reader tells two small discs from each other. */
export const HUES = 12;

/** A letter of a script with upper and lower case (Latin, Cyrillic, Greek, Armenian…) or a digit: one that stands alone beside another. */
const STANDS_ALONE = /^[\p{Lu}\p{Ll}\p{Lt}\p{N}]/u;
/** What an initial may start with; a word starting with neither (a dash, a quote, an emoji) is looked into for one. */
const LETTER = /[\p{L}\p{N}]/u;
/** A note in brackets after the name ("Ada Lovelace (she/her)"), which is not part of it. */
const NOTE = /\s[([（【].*$/su;
/** One code point and the marks on it: the grapheme where the engine has no `Intl.Segmenter`. */
const MARKED = /^.\p{M}*/su;

/**
 * The first grapheme cluster of `text`, which is never empty: a letter keeps the marks written on it. A plain letter
 * followed by another plain character needs no segmenter, and that is nearly every name, so one is built only when the
 * text could hold a cluster (U+0300 is where the combining marks start).
 */
const firstGrapheme = (text: string): string => {
  if (text.charCodeAt(0) < 0x300 && (text.length === 1 || text.charCodeAt(1) < 0x300)) return text.charAt(0);
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function')
    for (const { segment } of new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)) return segment;
  return MARKED.exec(text)?.[0] ?? '';
};

/**
 * **A name's initials**, as written (the look capitalizes them, so the language's own rule applies).
 *
 * - Two words or more: the first and the last ("Ada King Lovelace" is AL). One word: one ("Madonna" is M).
 * - A script without case takes one, the first: a Chinese, Japanese or Korean family name is written first and stands
 *   for the person, and two Arabic letters side by side join into what reads as a word (م and ع are "with").
 * - A name with no letter or digit at all (an emoji) is its first grapheme; an empty one is the empty string.
 */
export const initialsOf = (name: string): string => {
  const whole = name.trim().normalize();
  if (whole === '') return '';
  const letters: string[] = [];
  for (const word of whole.replace(NOTE, '').split(/\s+/)) {
    const at = word.search(LETTER);
    if (at !== -1) letters.push(firstGrapheme(word.slice(at)));
  }
  const first = letters[0];
  if (first === undefined) return firstGrapheme(whole);
  const last = letters[letters.length - 1] as string;
  return letters.length > 1 && STANDS_ALONE.test(first) && STANDS_ALONE.test(last) ? first + last : first;
};

/** A name's hue, 0 to `HUES - 1`: the same name is the same color everywhere, however it was spaced or composed. */
export const hueOf = (name: string): number => {
  /* eslint-disable no-bitwise -- a string hash IS bitwise: each step is kept to 32 bits */
  let hash = 0;
  for (const char of name.trim().normalize()) hash = (Math.imul(hash, 31) + (char.codePointAt(0) as number)) >>> 0;
  /** The high bits are folded in, since `% 12` reads mostly the low ones. */
  return ((hash ^ (hash >>> 15)) >>> 0) % HUES;
  /* eslint-enable no-bitwise */
};
