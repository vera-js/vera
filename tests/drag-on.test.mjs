/** **`dragOn()`**: one pointer's drag, Escape the drag's alone, and no listener left by a release inside `start`. Capture itself is the engines'. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { dragOn } from '../packages/components-utils/src/drag.ts';

const place = (start) => {
  const { window } = new JSDOM('<div></div>');
  const node = window.document.querySelector('div');
  let captured = null;
  node.setPointerCapture = (id) => {
    captured = id;
  };
  node.hasPointerCapture = (id) => captured === id;
  node.releasePointerCapture = () => {
    captured = null;
  };
  const seen = [];
  const release = dragOn(node, {
    start: () => start(() => release()),
    move: (event) => seen.push(`move ${event.clientX}`) > 0,
    end: (back) => seen.push(back ? 'back' : 'end'),
  });
  /** Whether it was left alone. */
  const send = (type, more = {}) => {
    const event = new window.MouseEvent(type, { bubbles: true, cancelable: true, button: 0, ...more });
    Object.assign(event, { pointerId: more.pointerId ?? 1, isPrimary: true });
    return node.dispatchEvent(event);
  };
  const heard = [];
  window.addEventListener('keydown', (event) => heard.push(event.key));
  const escape = () => node.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  return { seen, heard, send, escape, captured: () => captured };
};

test('one pointer moves it, Escape puts it back and reaches nobody else, and the next Escape does', () => {
  const { seen, heard, send, escape, captured } = place(() => true);
  send('pointerdown');
  assert.equal(captured(), 1);
  send('pointermove', { clientX: 5 });
  send('pointermove', { clientX: 9, pointerId: 2 });
  assert.deepEqual([escape(), seen, heard, captured()], [false, ['move 5', 'back'], [], null]);
  assert.deepEqual([escape(), heard], [true, ['Escape']]);
  send('pointerdown');
  send('pointerup');
  assert.deepEqual(seen, ['move 5', 'back', 'end']);
});

test('released inside start, as by a page that takes the element out at an input: no capture, and Escape reaches the page', () => {
  const { seen, heard, send, escape, captured } = place((release) => {
    release();
    return true;
  });
  send('pointerdown');
  assert.deepEqual([escape(), heard, captured(), seen], [true, ['Escape'], null, []]);
});

test('a move with button 0 and no other button held is a press, as WebKit says the first one after a native drag; no other move is', () => {
  const { seen, send, captured } = place(() => true);
  for (const more of [{ button: -1, buttons: 0 }, { button: -1, buttons: 1 }, { button: 0, buttons: 3 }, { button: 2, buttons: 1 }, { button: 2, buttons: 2 }]) {
    send('pointermove', more);
    assert.deepEqual([captured(), seen], [null, []], JSON.stringify(more));
  }
  assert.equal(send('pointermove', { button: 0, buttons: 1 }), false, 'taken, as a `pointerdown` is');
  assert.equal(captured(), 1);
  assert.equal(send('mousedown'), false, 'and the focus stays');
  send('pointermove', { button: -1, buttons: 1, clientX: 5 });
  send('pointerup');
  assert.deepEqual(seen, ['move 5', 'end']);
});

test('the press keeps the focus where it is only where a drag began', () => {
  let yes = false;
  const { send } = place(() => yes);
  send('pointerdown');
  assert.equal(send('mousedown'), true, 'a press that start refused');
  yes = true;
  send('pointerdown');
  assert.equal(send('mousedown'), false, 'CONTROL: one it took');
  send('pointerup');
  assert.equal(send('mousedown'), true, 'after it');
});
