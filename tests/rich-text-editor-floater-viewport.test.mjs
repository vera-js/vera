/**
 * **The floating toolbar follows the visual viewport**, in jsdom, from source: a phone's keyboard or a pinch moves the visual viewport without
 * a page scroll, and what is seen of the text is that viewport, so its `scroll` re-places the toolbar in a frame, as its `resize` does. The
 * resize row is the CONTROL that the stand-ins (a popover-capable toolbar, an `EventTarget` viewport) reach the floater at all; the viewport's
 * listeners are gone after `release`.
 */
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

registerHooks({
  resolve: (specifier, context, next) => {
    if (specifier === '@verajs/components-utils') return next(new URL('../packages/components-utils/src/index.ts', import.meta.url).href, context);
    if (specifier === '@verajs/shared-utils') return next(new URL('../packages/shared-utils/src/index.ts', import.meta.url).href, context);
    return next(specifier.startsWith('.') && context.parentURL?.endsWith('.ts') ? specifier.replace(/\.js$/, '.ts') : specifier, context);
  },
});
globalThis.__DEV__ = true;

const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;
for (const key of ['window', 'document', 'HTMLElement', 'Node', 'Element', 'Text', 'Event', 'CustomEvent', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame'])
  globalThis[key] = win[key];
/** jsdom has no popovers: these are enough for the floater to take the toolbar. */
win.HTMLElement.prototype.showPopover = function () {};
win.HTMLElement.prototype.hidePopover = function () {};
const viewport = new win.EventTarget();
Object.defineProperty(win, 'visualViewport', { value: viewport, configurable: true });

const { borrow, borrowStyle } = await import(new URL('../packages/components-utils/src/index.ts', import.meta.url).href);
const { floater } = await import(new URL('../packages/components/rich-text-editor/src/live/floating.ts', import.meta.url).href);

const frame = () => new Promise((resolve) => win.requestAnimationFrame(() => resolve()));

const make = () => {
  const host = win.document.createElement('div');
  const toolbar = win.document.createElement('div');
  host.append(toolbar);
  win.document.body.append(host);
  let asked = 0;
  const floats = floater(host, () => { asked++; return { left: 0, right: 10, top: 0, bottom: 10 }; }, { borrow, borrowStyle });
  floats.set(toolbar);
  return { floats, asked: () => asked, done: () => { floats.release(); host.remove(); } };
};

test('control: the viewport\'s resize re-places the toolbar in a frame', async () => {
  const { asked, done } = make();
  const before = asked();
  viewport.dispatchEvent(new win.Event('resize'));
  await frame();
  assert.equal(asked(), before + 1);
  done();
});

test('the viewport\'s scroll re-places the toolbar in a frame, and not after release', async () => {
  const { asked, done } = make();
  const before = asked();
  viewport.dispatchEvent(new win.Event('scroll'));
  await frame();
  assert.equal(asked(), before + 1, 'a keyboard or a pinch moved what is seen; the toolbar was not placed again');
  done();
  viewport.dispatchEvent(new win.Event('scroll'));
  await frame();
  assert.equal(asked(), before + 1, 'released: the listener is gone');
});
