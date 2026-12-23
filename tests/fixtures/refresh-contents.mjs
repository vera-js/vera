/**
 * Refresh contents and where each goes: `itself` (the document's own URL), `nowhere` (not a refresh), else a URL relative
 * to the document's base. Read by `tests/refresh-target.test.mjs` and by `tests/browser/refresh-target.test.js`, which
 * asks the engines. Every delay is under a second, so a row in a browser is short.
 */
export const CONTENTS = [
  ['0', 'itself'],
  ['0;', 'itself'],
  ['0 ', 'itself'],
  [' \t0;url=x', 'x'],
  ['0;url=x', 'x'],
  ["0;url='x'", 'x'],
  ["0;url='x'y", 'x'],
  ['0;url="x', 'x'],
  ['0, x', 'x'],
  ['0 url=x', 'x'],
  ['0 x', 'x'],
  ['0;url = x', 'x'],
  ['0;URL=x', 'x'],
  ['0;"x"', 'x'],
  ['0.5;x', 'x'],
  ['0.1.2;x', 'x'],
  ['.5;x', 'x'],
  ['0;url=', ''],
  ['0;url', 'url'],
  ['0;urls', 'urls'],
  ['0;ur=x', 'ur=x'],
  ['0; ;x', ';x'],
  ['0;url=/y?a=1#b', '/y?a=1#b'],
  ['0;url=../up', '../up'],
  ['', 'nowhere'],
  ['x', 'nowhere'],
  [';url=x', 'nowhere'],
  ['0x', 'nowhere'],
  ['0url=x', 'nowhere'],
  ['-1;x', 'nowhere'],
  ['+0;x', 'nowhere'],
];
