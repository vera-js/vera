/**
 * **`gridNext` of `@verajs/hooks/roving-focus`, over boxes planted in jsdom** (which has no layout): the nearest of the next line, the ends,
 * what cannot take focus, and a fuzz against a plain reference that looks at every box. The engines' own lines are a browser row of the
 * first component that uses it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';
import { extendSeeds } from './fuzz-seeds.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/' });
for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'Event', 'KeyboardEvent', 'MutationObserver']) globalThis[key] = dom.window[key];
const { gridNext, rovingFocus } = await load('hooks/roving-focus');
const doc = dom.window.document;

/** Items with boxes `[left, top, width, height]`; `read` counts the boxes asked for. */
const group = (boxes) => {
  const list = doc.body.appendChild(doc.createElement('div'));
  const counts = { read: 0 };
  const items = boxes.map(([left, top, width, height]) => {
    const item = list.appendChild(doc.createElement('button'));
    item.getBoundingClientRect = () => {
      counts.read++;
      return { left, top, width, height, right: left + width, bottom: top + height };
    };
    return item;
  });
  return { list, items, counts };
};
const all = () => true;
/** Nine in lines of four, four and one, 100 by 80, with gaps of 10. */
const NINE = Array.from({ length: 9 }, (_, i) => [(i % 4) * 110, Math.floor(i / 4) * 90, 100, 80]);
const go = (items, index, key, reachable = all) => gridNext(items, index, key, { orientation: 'both', rtl: false, wrap: false }, reachable);

test('Up and Down go to the item above and below; past the ends it stays; every other key is the group\'s', () => {
  const { items } = group(NINE);
  assert.deepEqual([go(items, 1, 'ArrowDown'), go(items, 5, 'ArrowUp'), go(items, 0, 'ArrowUp'), go(items, 8, 'ArrowDown')], [5, 1, 0, 8]);
  for (const key of ['ArrowLeft', 'ArrowRight', 'Home', 'End', 'a']) assert.equal(go(items, 1, key), undefined, key);
});

test('a shorter last line: the nearest of it; from it, the one above the same place', () => {
  const { items } = group(NINE);
  assert.deepEqual([go(items, 7, 'ArrowDown'), go(items, 8, 'ArrowUp')], [8, 4]);
});

test('two as near: the earlier, both ways', () => {
  const { items } = group([[0, 0, 100, 80], [100, 0, 100, 80], [50, 90, 100, 80], [0, 180, 100, 80], [100, 180, 100, 80]]);
  assert.deepEqual([go(items, 2, 'ArrowUp'), go(items, 2, 'ArrowDown')], [0, 3]);
});

test('an item that cannot take focus is passed for the next nearest, a line of them for the line after; one with no box is none', () => {
  const { items } = group(NINE);
  assert.equal(go(items, 1, 'ArrowDown', (i) => i !== 5), 4);
  assert.equal(go(items, 1, 'ArrowDown', (i) => i < 4 || i > 7), 8);
  assert.equal(go(items, 1, 'ArrowDown', (i) => i < 4), 1);
  const gone = group(NINE.map((box, i) => (i === 5 ? [0, 0, 0, 0] : box))).items;
  assert.equal(go(gone, 1, 'ArrowDown'), 4);
  assert.equal(go(gone, 8, 'ArrowUp'), 4, 'nor does it end the line it stands in, at 0 and so above all');
});

test('a line of unequal heights is one line, and a pixel over the line before is let go', () => {
  const { items } = group([[0, 0, 100, 80], [110, 0, 100, 40], [0, 79.5, 100, 80], [110, 79.5, 100, 80]]);
  assert.deepEqual([go(items, 0, 'ArrowDown'), go(items, 1, 'ArrowDown'), go(items, 3, 'ArrowUp')], [2, 3, 1]);
});

test('in a thousand items a key reads the two lines and no more', () => {
  const { items, counts } = group(Array.from({ length: 1000 }, (_, i) => [(i % 4) * 110, Math.floor(i / 4) * 90, 100, 80]));
  assert.equal(go(items, 500, 'ArrowDown'), 504);
  assert.ok(counts.read > 4 && counts.read < 12, `CONTROL, it was counted: ${counts.read}`);
});

test('through the hook: gridNext moves focus and the tab stop, and Left and Right go on over the line\'s end; without it Down is the next one (CONTROL)', () => {
  for (const next of [gridNext, undefined]) {
    const { list, items } = group(NINE);
    const roving = rovingFocus(list, { items: () => items, orientation: 'both', wrap: false, next });
    roving.focus(items[1]);
    const press = (key) => doc.activeElement.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    press('ArrowDown');
    assert.equal(items.indexOf(doc.activeElement), next === undefined ? 2 : 5);
    assert.equal(items.filter((item) => item.getAttribute('tabindex') === '0').length, 1);
    roving.focus(items[3]);
    press('ArrowRight');
    assert.equal(items.indexOf(doc.activeElement), 4);
    roving.release();
  }
});

/** The same by looking at every box: the nearest line past the item that has one to take, and the nearest middle in it. */
const plain = (lines, index, down, reachable) => {
  const at = lines.findIndex((line) => line.includes(index));
  const order = down ? lines.slice(at + 1) : lines.slice(0, at).reverse();
  const line = order.find((each) => each.some(reachable));
  return line === undefined ? null : line.filter(reachable);
};
test('fuzz: wrapped lines of any widths, with items that cannot take focus', () => {
  let moved = 0;
  for (const seed of extendSeeds([1, 2, 3, 4, 5, 6, 7, 8])) {
    let state = seed * 2654435761 || 1;
    const random = (n) => ((state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff) >> 8) % n;
    for (let round = 0; round < 40; round++) {
      const boxes = [];
      const lines = [];
      for (let top = 0, line = 0, i = 0; line < 2 + random(4); line++) {
        const tall = 40 + random(60);
        const mine = [];
        for (let left = 0, n = 1 + random(5); n > 0; n--, i++) {
          const width = 30 + random(90);
          boxes.push([left, top, width, 20 + random(tall - 19)]);
          mine.push(i);
          left += width + 10;
        }
        /** One as tall as the line, so the next begins past it. */
        boxes[mine[random(mine.length)]][3] = tall;
        /** All at the line's start, in its middle, or at its end. */
        const align = random(3) / 2;
        for (const each of mine) boxes[each][1] += (tall - boxes[each][3]) * align;
        lines.push(mine);
        top += tall + 10;
      }
      const off = new Set(boxes.flatMap((_, i) => (random(5) === 0 ? [i] : [])));
      const reachable = (i) => !off.has(i);
      const { items, list } = group(boxes);
      const index = random(items.length);
      const middle = (i) => boxes[i][0] * 2 + boxes[i][2];
      for (const down of [true, false]) {
        const choices = plain(lines, index, down, reachable);
        const least = choices === null ? null : Math.min(...choices.map((i) => Math.abs(middle(i) - middle(index))));
        const want = choices === null ? index : choices.find((i) => Math.abs(middle(i) - middle(index)) === least);
        assert.equal(go(items, index, down ? 'ArrowDown' : 'ArrowUp', reachable), want, `seed ${seed} round ${round} from ${index} ${down}`);
        if (want !== index) moved++;
      }
      list.remove();
    }
  }
  assert.ok(moved > 200, `CONTROL, it moved: ${moved}`);
});
