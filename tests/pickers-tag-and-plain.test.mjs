/**
 * **A page with a picker's tag and its `./plain` form at once**, in jsdom, both builds: the tag writes the mark the plain form looks for, so its host is found by it too, and must not be served
 * a second time. One button and one popover each, whichever comes first, and after `adopt` is asked again; a press opens the one it is in, and a choice is told once.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { load } from './dist.mjs';
import { popovers } from './popovers.mjs';

const { window } = new JSDOM('<!doctype html><html lang="en-US"><body></body></html>', { url: 'https://app.example/', pretendToBeVisual: true, virtualConsole: new VirtualConsole() });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'ShadowRoot', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MutationObserver'])
  globalThis[key] = window[key];
popovers(window);
console.warn = () => {};
const { flush, wire } = await load('core');
wire([(await load('renderer')).renderer]);
const settle = async () => {
  for (let i = 0; i < 4; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 3));
  }
};
const all = (host, name) => host.querySelectorAll(`[data-vera-part="${name}"]`);

for (const { name, type, value, choose } of [
  { name: 'date-picker', type: 'date', value: '2026-12-16', choose: (host) => host.querySelector('td[data-date="2026-12-18"]') },
  { name: 'time-picker', type: 'time', value: '08:00', choose: (host) => all(host, 'popup')[0].children[2] },
]) {
  const inner = `<label>When <input type="${type}" value="${value}"></label>`;
  const plain = `<div data-vera-${name}>${inner}</div>`;
  const tag = `<vera-${name}>${inner}</vera-${name}>`;
  test(`${name}: a tag and a box of the page's own in one page have one button and one popover each, and a choice is told once`, async () => {
    /** In the page before either script, so the plain form meets a tag that is not yet one. */
    document.body.innerHTML = plain + tag;
    const { adopt } = await load(`vera-components/${name}/plain`);
    adopt(document);
    await settle();
    await load(`vera-components/${name}`);
    await settle();
    const added = document.createElement('section');
    added.innerHTML = tag + plain;
    document.body.append(added);
    await settle();
    /** Each asked again, as the animation's start and a press of the focus do in an engine. */
    adopt(document);
    for (const host of document.querySelectorAll(`[data-vera-${name}], vera-${name}`)) host.dispatchEvent(new window.Event('focusin', { bubbles: true, composed: true }));
    await settle();
    const hosts = [...document.querySelectorAll(`div[data-vera-${name}], vera-${name}`)];
    assert.deepEqual(hosts.map(({ localName }) => localName), ['div', `vera-${name}`, `vera-${name}`, 'div'], 'CONTROL');
    assert.ok(hosts.every((host) => host.hasAttribute(`data-vera-${name}`)), 'CONTROL: the tag has the mark the plain form looks for');
    for (const host of hosts) {
      assert.deepEqual([all(host, 'trigger').length, all(host, 'popup').length], [1, 1], host.outerHTML.slice(0, 200));
      const heard = [];
      host.addEventListener('change', () => heard.push(host.querySelector('input').value));
      all(host, 'trigger')[0].dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail: 1 }));
      await settle();
      assert.deepEqual(hosts.filter((each) => all(each, 'popup')[0].matches(':popover-open')), [host], 'its own opens, and no other');
      choose(host).dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail: 1 }));
      await settle();
      assert.equal(heard.length, 1, 'told once');
      assert.notEqual(heard[0], value);
      /** A second serving takes the first one's button and popover for the page's own: what it leaves is a second anchor, given at the first opening. */
      assert.equal(host.querySelector('input').getAttribute('style').match(/--_vera-/g).length, 1, 'served once');
    }
  });
}
