/** **examples/file-browser is short enough to copy**: the page's own script has a limit, read here, blank lines and comments not counted. Past it, it is a component. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { withoutComments } from './source-comments.mjs';

const LIMIT = 150;

test(`the page's script is at most ${LIMIT} lines of code`, () => {
  const source = readFileSync(new URL('../examples/file-browser/browser.js', import.meta.url), 'utf8');
  const lines = withoutComments(source, 'browser.js').split('\n').filter((line) => line.trim() !== '');
  assert.ok(lines.length > 60, `CONTROL, it was read: ${lines.length}`);
  assert.ok(lines.length <= LIMIT, `${lines.length} lines`);
});
