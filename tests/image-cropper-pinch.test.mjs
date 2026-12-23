/**
 * **<vera-image-cropper>'s pinch, through its built bundle in jsdom, both builds**: what is listened to while no finger is down, and what is
 * given back. The gesture is the browser's rows (`tests/browser/image-cropper-pinch.test.js`): jsdom has no layout.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { load } from './dist.mjs';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver'])
  globalThis[key] = win[key];

const { flush } = await load('core');
await load('vera-components/image-cropper');
const settle = async () => {
  flush();
  await new Promise((resolve) => setTimeout(resolve, 5));
  flush();
};
const finger = (type, pointerId) => Object.assign(new win.Event(type, { bubbles: true }), { pointerId, pointerType: 'touch', clientX: 0, clientY: 0 });

test('with no finger down only its coming is listened for; the rest while one is down, and nothing once taken out', async () => {
  /** Outside the page until its listeners are counted: it is served as it comes in. */
  const holder = document.createElement('div');
  holder.innerHTML = `<vera-image-cropper><div data-vera-part="picture"><img alt=""></div>${['left', 'top', 'width', 'height'].map((side) => `<input type="number" data-vera-part="${side}">`).join('')}</vera-image-cropper>`;
  const host = holder.firstElementChild;
  const picture = host.firstElementChild;
  const heard = new Set();
  for (const [method, act] of [['addEventListener', 'add'], ['removeEventListener', 'delete']]) {
    const native = picture[method];
    picture[method] = function (type, ...rest) {
      heard[act](type);
      return native.call(this, type, ...rest);
    };
  }
  document.body.replaceChildren(host);
  await settle();
  assert.deepEqual([...heard].sort(), ['pointerdown', 'wheel']);
  picture.dispatchEvent(finger('pointerdown', 1));
  assert.deepEqual([...heard].sort(), ['pointercancel', 'pointerdown', 'pointermove', 'pointerup', 'wheel'], 'CONTROL: a finger is down');
  picture.dispatchEvent(finger('pointerup', 1));
  assert.deepEqual([...heard].sort(), ['pointerdown', 'wheel']);
  picture.dispatchEvent(finger('pointerdown', 1));
  host.remove();
  await settle();
  assert.deepEqual([...heard], []);
});
