/**
 * **What of a toolbar's row goes behind its More button**, as a pure function of where everything stands on one line:
 * the cut at its exact edge, the control with the focus, separators, what is written after the button, and right to left.
 * The row itself, measured and marked, is `tests/browser/toolbar-more.test.js`'s.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { foldRow } from '../packages/components/toolbar/src/toolbar/fold.ts';

const GAP = 4;
/** A line of `names` with a gap: `|` is a separator of 1, `+` the button of 50, anything else a control of 60. */
const line = (names, rtl = false) => {
  let at = 100;
  return names.map((name) => {
    const width = name === '|' ? 1 : name === '+' ? 50 : 60;
    const left = at;
    at += width + GAP;
    return rtl ? { left: -left - width, right: -left, separator: name === '|' } : { left, right: left + width, separator: name === '|' };
  });
};
/** What stays, in order, the button included. */
const shown = (text, room, { kept, rtl } = {}) => {
  const names = text.split(' ');
  const out = foldRow(line(names, rtl), room, names.indexOf('+'), kept === undefined ? -1 : names.indexOf(kept));
  return names.filter((_, i) => !out.has(i)).join(' ');
};

test('everything stays at the exact width of the controls, the button not counted, and one less folds the row', () => {
  assert.equal(shown('a b c +', 188), 'a b c +');
  assert.equal(shown('a b c +', 187), 'a b +');
  assert.equal(shown('a b c +', 178), 'a b +', 'two controls and the button: 60 + 4 + 60 + 4 + 50');
  assert.equal(shown('a b c +', 177), 'a +');
  assert.equal(shown('a b c +', 10), '+', 'the button alone, however narrow');
});

test('right to left folds as left to right does', () => {
  for (const room of [188, 187, 178, 177, 10]) assert.equal(shown('a b c +', room, { rtl: true }), shown('a b c +', room), String(room));
});

test('the control with the focus stays, and the others make room for it', () => {
  assert.equal(shown('a b c d +', 200), 'a b +', 'CONTROL: without the focus');
  assert.equal(shown('a b c d +', 200, { kept: 'd' }), 'a d +');
  assert.equal(shown('a b c d +', 10, { kept: 'd' }), 'd +');
});

test('a separator stays only between two shown controls, and one at the end alone folds nothing', () => {
  assert.equal(shown('a | b | c +', 193), 'a | b +', 'the one before what went goes too');
  assert.equal(shown('a | | c d +', 193), 'a | c +', 'two side by side (what was between them is hidden by its author) are one');
  assert.equal(shown('a b | +', 124), 'a b | +');
});

test('what is written after the button goes first, and all of it', () => {
  assert.equal(shown('a + b c', 188), 'a + b c', 'CONTROL: it fits');
  assert.equal(shown('a + b c', 187), 'a +');
});

test('with no button on the line, nothing folds', () => {
  assert.equal(shown('a b c', 10), 'a b c');
});
