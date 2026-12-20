/**
 * **`quoted()` shows every character a quoted value holds**: what `JSON.stringify` leaves raw but a terminal, a log
 * viewer or a page can still act on or hide (DEL and U+0080–U+009F, the zero-width and directional marks, the line and
 * paragraph separators, the embedding, override and isolate controls, the invisible operators, the byte-order mark, the
 * characters that render blank or join unseen, and the tags past the BMP, which can smuggle a hidden string after a
 * visible name) arrives as `\uXXXX`, a tag as both halves of its pair, in shared-utils' copy and in ssr's twin alike. A crafted file name such as `report\u202egpj.exe` then reads
 * as the characters it is, never as `report.exe` shown backwards as a `.jpg`.
 *
 * Exact sets, both ways: every code point of every class is escaped, and the code points around each class (and ordinary
 * accented and CJK text) are not, so a class widened or narrowed by one fails by name.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { quoted as sharedQuoted } from '../packages/shared-utils/dist/development/vera-shared-utils.js';
import { quoted as ssrQuoted } from '../packages/ssr/dist/vera/report.js';

/** Each class, by its first and last code point. */
const CLASSES = [
  ['DEL and the controls after it', 0x7f, 0x9f],
  ['the Arabic letter mark', 0x61c, 0x61c],
  ['the zero-width and directional marks', 0x200b, 0x200f],
  ['the line and paragraph separators', 0x2028, 0x2029],
  ['the embedding and override controls', 0x202a, 0x202e],
  ['the invisible operators', 0x2060, 0x2064],
  ['the isolate controls', 0x2066, 0x2069],
  ['the byte-order mark', 0xfeff, 0xfeff],
  ['the soft hyphen', 0xad, 0xad],
  ['the combining grapheme joiner', 0x34f, 0x34f],
  ['the Hangul choseong and jungseong fillers', 0x115f, 0x1160],
  ['the Khmer inherent vowels', 0x17b4, 0x17b5],
  ['the Mongolian vowel separator', 0x180e, 0x180e],
  ['the Hangul filler', 0x3164, 0x3164],
  ['the halfwidth Hangul filler', 0xffa0, 0xffa0],
  ['the tags', 0xe0000, 0xe007f],
];
/** A code point's JSON escape: a code point past the BMP is written as the two halves of its UTF-16 pair. */
const hex = (cp) => [...String.fromCodePoint(cp)].flatMap((c) => [...Array(c.length).keys()].map((i) => c.charCodeAt(i)))
  .map((u) => `\\u${u.toString(16).padStart(4, '0')}`).join('');
const codeName = (cp) => `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`;
const COPIES = [['shared-utils', sharedQuoted], ['ssr', ssrQuoted]];

for (const [copy, quoted] of COPIES) {
  test(`${copy}: every code point of every class is written as \\uXXXX`, () => {
    let checked = 0;
    for (const [label, first, last] of CLASSES) {
      for (let cp = first; cp <= last; cp++) {
        const out = quoted(`a${String.fromCodePoint(cp)}b`);
        assert.equal(out, `"a${hex(cp)}b"`, `${label}: ${codeName(cp)}`);
        checked++;
      }
    }
    /** The exact count of code points the classes hold: a class that loses one fails here as well as by name above. */
    assert.equal(checked, 33 + 1 + 5 + 2 + 5 + 5 + 4 + 1 + 1 + 1 + 2 + 2 + 1 + 1 + 1 + 128);
  });

  test(`${copy}: the code points beside each class, and ordinary text, stay as they are`, () => {
    const neighbors = [0x7e, 0xa0, 0xac, 0xae, 0x34e, 0x350, 0x61b, 0x61d, 0x115e, 0x1161, 0x17b3, 0x17b6, 0x180d, 0x180f,
      0x200a, 0x2010, 0x2027, 0x202f, 0x205f, 0x2065, 0x206a, 0x3163, 0x3165, 0xfefe, 0xff00, 0xff9f, 0xffa1,
      0xdffff, 0xe0080, 0x1f600];
    for (const cp of neighbors) {
      const ch = String.fromCodePoint(cp);
      assert.equal(quoted(`a${ch}b`), `"a${ch}b"`, `${codeName(cp)} is not escaped`);
    }
    assert.equal(quoted('café 日本 naïve'), '"café 日本 naïve"', 'accented and CJK text stays raw');
    assert.equal(quoted('a\n[vera] fake\x1b[2K'), '"a\\n[vera] fake\\u001b[2K"', 'a control below U+0020 is still JSON\'s own escape');
  });

  test(`${copy}: the 80-character cut is made before the escape, so it never splits one`, () => {
    const text = `${'x'.repeat(79)}\u202e${'y'.repeat(10)}`;
    assert.equal(quoted(text), `"${'x'.repeat(79)}\\u202e…"`, 'the override at the cut arrives whole');
    assert.equal(quoted(text, Infinity), `"${'x'.repeat(79)}\\u202e${'y'.repeat(10)}"`, 'and in the no-truncate mode');
  });

  test(`${copy}: a crafted name reads as the characters it holds`, () => {
    assert.equal(quoted('report\u202egpj.exe'), '"report\\u202egpj.exe"');
    assert.equal(quoted('a\u009b2Jb'), '"a\\u009b2Jb"', 'the one-byte CSI (U+009B) is not passed to the terminal');
    /** ASCII smuggling: the tags spell "rm" after a visible name, and arrive as two escaped pairs. */
    assert.equal(quoted('invoice\u{E0072}\u{E006D}.pdf'), '"invoice\\udb40\\udc72\\udb40\\udc6d.pdf"', 'a tag-smuggled name shows its tags');
  });
}

test('the two copies agree over the whole BMP, the tag block and the code points around it, and an emoji', () => {
  const astral = [...Array(0xe0100 - 0xdff00).keys()].map((k) => 0xdff00 + k).concat([0x1f600, 0x10000, 0x10ffff]);
  for (const cp of [...Array(0x10000).keys()].concat(astral)) {
    if (cp >= 0xd800 && cp <= 0xdfff) continue;
    const text = `a${String.fromCodePoint(cp)}b`;
    if (sharedQuoted(text) !== ssrQuoted(text)) assert.fail(`U+${cp.toString(16).toUpperCase()}: ${sharedQuoted(text)} vs ${ssrQuoted(text)}`);
  }
});
