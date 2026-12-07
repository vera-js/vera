/**
 * **Whether an attribute value is a script URL, as the URL parser decides it** — the one oracle the injection tests
 * judge a URL attribute by. A test's own regex was wrong both ways (2026-12-07, a rotated seed): `/^\s*javascript:/i`
 * flagged `\u00a0javascript:x`, which the parser reads as a RELATIVE path (it resolves under the base: only U+0000 to U+001F and
 * the space are trimmed, and `\s` also matches U+00A0), and it passed `\u0001javascript:x` and `java\tscript:x`, both
 * script URLs (the parser trims the controls and removes every tab and newline). So the parser answers, never a regex.
 * Pinned both ways by `SCRIPT_URL_CASES`, which every user runs as its control.
 */
const BASE = 'https://b.test/d/';

export const isScriptUrl = (value) => {
  try {
    return new URL(value, BASE).protocol === 'javascript:';
  } catch {
    return false;
  }
};

/** [value, is a script URL]: each direction the old regex got wrong, and a plain case of each. */
export const SCRIPT_URL_CASES = [
  ['javascript:x', true],
  [' JavaScript:x', true],
  ['\u0001javascript:x', true],
  ['java\tscript:x', true],
  ['\u00a0javascript:x', false],
  ['\ufeffjavascript:x', false],
  ['https://ok.test/', false],
];
