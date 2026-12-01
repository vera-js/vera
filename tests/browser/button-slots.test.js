/**
 * **<vera-button> on a page that wires light-DOM slots**, in the three engines. The slots module parks a light-DOM
 * component's authored children in a hidden `<ins data-vm-unassigned>` until a slot claims them; the button's children
 * are its control, never slot content, so it declares `ownsChildren` and its `<button>` stays in place, visible and
 * clickable. Without the flag every button on such a page vanished (the demo corpus found it). Slots captures a host at
 * its `init` and parks what it still holds at the end of a LATER render, any render on the page: the button renders no
 * template, so the row puts it before a neighbor that renders. With the neighbor first, nothing renders after the
 * button is captured and the row stayed green with the flag removed (measured on all three engines). Its own file
 * because `wire()` is page-wide: the other button rows run without slots.
 */
import { expect } from '@esm-bundle/chai';
import { define, flush, html, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import { slots } from '../../packages/renderer/dist/development/vera-renderer-slots.js';
import '../../packages/components/button/dist/development/vera-button.js';
import { ON } from './engine.js';

wire([renderer, slots]);
define({ tag: 'x-renders-own' }, () => () => html`<b>own</b>`);

const mount = async (inner) => {
  const wrap = document.createElement('div');
  wrap.innerHTML = inner;
  document.body.append(wrap);
  flush();
  await Promise.resolve();
  flush();
  return wrap;
};

describe('vera-button: on a page with light-DOM slots', () => {
  it("the author's <button> stays in place and visible (CONTROL: a component without ownsChildren has its children parked)", async () => {
    const wrap = await mount('<vera-button variant="brand" appearance="filled"><button type="button">Save</button></vera-button><x-renders-own><span>parked</span></x-renders-own>');
    const parked = wrap.querySelector('x-renders-own span');
    expect(parked?.closest('[data-vm-unassigned]'), 'CONTROL: slots are wired, so a plain light-DOM component parks its child').to.not.equal(null);
    const button = wrap.querySelector('vera-button > button');
    expect(button, `${ON}: the control is still the host's own child`).to.not.equal(null);
    expect(button.closest('[data-vm-unassigned]'), `${ON}: it is not parked`).to.equal(null);
    const box = button.getBoundingClientRect();
    expect(box.width > 0 && box.height > 0, `${ON}: it has a box on the page`).to.equal(true);
    let clicks = 0;
    button.addEventListener('click', () => clicks++);
    button.click();
    expect(clicks, `${ON}: and it is the same live button`).to.equal(1);
    wrap.remove();
  });
});
