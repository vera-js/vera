/**
 * **<vera-sortable-list> in the three engines: what jsdom cannot answer.** A real mouse drag over real boxes, the click
 * its release makes, real keys on the author's buttons, focus after the DOM moves, the list scrolling under a held row,
 * the form's order, the look (targets, reduced motion, a page's own `touch-action`), and axe-core with
 * its control. A real finger is not here: `sendMouse` has none, so touch is read from the computed `touch-action` alone.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys, sendMouse, resetMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import '@vera-components/sortable-list';
import { ON } from './engine.js';

wire([renderer]);

await new Promise((resolve, reject) => {
  const script = document.createElement('script');
  script.src = '/node_modules/axe-core/axe.min.js';
  script.onload = resolve;
  script.onerror = reject;
  document.head.appendChild(script);
});

const settle = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const row = (name, more = '') => `<li id="${name}"><button type="button" data-vera-part="handle" aria-label="Move ${name}"></button> ${name}<input type="hidden" name="order" value="${name}">${more}</li>`;
/** Heights differ, so a row's place is not a multiple of one height. */
const FOUR = `<ul>${row('Milk')}${row('Bread', '<br>two lines')}${row('Eggs')}${row('Salt')}</ul>`;

let fixture;
let host;
let heard;
const mount = async (markup = `<vera-sortable-list>${FOUR}</vera-sortable-list>`) => {
  fixture = document.createElement('div');
  fixture.innerHTML = markup;
  document.body.append(fixture);
  host = fixture.querySelector('vera-sortable-list');
  heard = [];
  for (const type of ['beforesortablechange', 'sortablechange']) host.addEventListener(type, (event) => heard.push(`${type} ${event.detail.from} ${event.detail.to} ${event.detail.reason}`));
  await settle();
};
afterEach(async () => {
  await resetMouse();
  fixture?.remove();
  window.scrollTo(0, 0);
});
const $ = (selector) => fixture.querySelector(selector);
const handle = (name) => $(`#${name} [data-vera-part="handle"]`);
const order = () => [...host.querySelectorAll('li')].map((item) => item.id).join(' ');
const at = (node, by = 0) => {
  const box = node.getBoundingClientRect();
  return [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2 + by)];
};
const move = (position) => sendMouse({ type: 'move', position });

describe('vera-sortable-list', () => {
  it('a mouse drag moves the item once, at the release, and the release is not a press', async () => {
    await mount();
    await move(at(handle('Milk')));
    await sendMouse({ type: 'down' });
    await move(at(handle('Milk'), 2));
    expect(host.hasAttribute('data-vera-sorting'), `${ON}: CONTROL, two pixels are a press`).to.equal(false);
    const to = at($('#Eggs'), 6);
    await move(to);
    await settle();
    expect(host.getAttribute('data-vera-sorting'), ON).to.equal('pointer');
    expect(order(), `${ON}: the DOM is as it was`).to.equal('Milk Bread Eggs Salt');
    expect(Math.abs(at(handle('Milk'))[1] - to[1]) <= 1, `${ON}: the handle is under the pointer`).to.equal(true);
    await sendMouse({ type: 'up' });
    await settle();
    expect(order(), ON).to.equal('Bread Eggs Milk Salt');
    expect(heard, ON).to.deep.equal(['beforesortablechange 0 2 pointer', 'sortablechange 0 2 pointer']);
    expect(host.hasAttribute('data-vera-sorting'), `${ON}: the click picked nothing up`).to.equal(false);
    expect(document.activeElement === handle('Milk'), `${ON}: focus`).to.equal(true);
    expect($('#Milk').hasAttribute('style') || $('#Bread').hasAttribute('style'), `${ON}: nothing left behind`).to.equal(false);
    await sendMouse({ type: 'click', position: at(handle('Salt')) });
    expect(host.getAttribute('data-vera-sorting'), `${ON}: CONTROL, a press picks up`).to.equal('keyboard');
  });

  it('the rows are drawn, while held, where they will be', async () => {
    await mount();
    await emulateMedia({ reducedMotion: 'reduce' });
    const tops = () => Object.fromEntries(['Milk', 'Bread', 'Eggs', 'Salt'].map((name) => [name, Math.round($(`#${name}`).getBoundingClientRect().top)]));
    const before = tops();
    handle('Milk').click();
    await sendKeys({ press: 'ArrowDown' });
    await sendKeys({ press: 'ArrowDown' });
    await settle();
    const drawn = tops();
    expect(drawn, `${ON}: CONTROL, they moved`).to.not.deep.equal(before);
    handle('Milk').click();
    await settle();
    expect(order(), ON).to.equal('Bread Eggs Milk Salt');
    for (const [name, top] of Object.entries(tops())) expect(Math.abs(top - drawn[name]) <= 1, `${ON}: ${name} ${top} ${drawn[name]}`).to.equal(true);
    await emulateMedia({ reducedMotion: 'no-preference' });
  });

  it('by real keys: Space, the arrows, Space; Enter and Escape; focus stays on the handle', async () => {
    await mount();
    handle('Milk').focus();
    await sendKeys({ press: 'ArrowDown' });
    expect(host.hasAttribute('data-vera-sorting'), `${ON}: CONTROL`).to.equal(false);
    await sendKeys({ press: 'Space' });
    await sendKeys({ press: 'ArrowDown' });
    await sendKeys({ press: 'Space' });
    expect(order(), ON).to.equal('Bread Milk Eggs Salt');
    expect(document.activeElement === handle('Milk'), `${ON}: focus after the DOM moved`).to.equal(true);
    expect(heard.at(-1), ON).to.equal('sortablechange 0 1 keyboard');
    await sendKeys({ press: 'Enter' });
    await sendKeys({ press: 'End' });
    await sendKeys({ press: 'Escape' });
    expect(order(), ON).to.equal('Bread Milk Eggs Salt');
    expect(document.activeElement === handle('Milk'), ON).to.equal(true);
  });

  it('with no drag: a press on the handle, then on a row\'s text', async () => {
    await mount();
    await sendMouse({ type: 'click', position: at(handle('Salt')) });
    expect(document.activeElement === handle('Salt'), `${ON}: focus, in WebKit too`).to.equal(true);
    const bread = $('#Bread').getBoundingClientRect();
    await sendMouse({ type: 'click', position: [Math.round(bread.right - 20), Math.round(bread.top + 10)] });
    await settle();
    expect(order(), ON).to.equal('Milk Salt Bread Eggs');
    await sendMouse({ type: 'click', position: at(handle('Salt')) });
    expect(host.getAttribute('data-vera-sorting'), `${ON}: CONTROL, held`).to.equal('keyboard');
    await sendMouse({ type: 'click', position: [Math.round(bread.right - 20), Math.round(host.getBoundingClientRect().bottom + 100)] });
    expect(host.hasAttribute('data-vera-sorting'), `${ON}: a press outside puts it back`).to.equal(false);
    expect(order(), ON).to.equal('Milk Salt Bread Eggs');
  });

  it('the form submits the author\'s fields in the new order', async () => {
    await mount(`<form><vera-sortable-list>${FOUR}</vera-sortable-list></form>`);
    const sent = () => new FormData($('form')).getAll('order').join(' ');
    expect(sent(), `${ON}: CONTROL`).to.equal('Milk Bread Eggs Salt');
    handle('Salt').click();
    await sendKeys({ press: 'Home' });
    handle('Salt').click();
    expect(sent(), ON).to.equal('Salt Milk Bread Eggs');
  });

  it('a scroller scrolls while a row is held at its edge, and the row reaches the last place', async () => {
    const many = Array.from({ length: 30 }, (_, i) => row(`n${i}`)).join('');
    await mount(`<div id="box" style="block-size:200px;overflow:auto"><vera-sortable-list><ul>${many}</ul></vera-sortable-list></div>`);
    const box = $('#box');
    const [x, y] = at(handle('n0'));
    await move([x, y]);
    await sendMouse({ type: 'down' });
    await move([x, y + 40]);
    await settle();
    await settle();
    expect(box.scrollTop, `${ON}: CONTROL, not at the edge`).to.equal(0);
    await move([x, Math.round(box.getBoundingClientRect().bottom) - 3]);
    const end = box.scrollHeight - box.clientHeight;
    for (let i = 0; i < 300 && box.scrollTop < end - 8; i++) await settle();
    expect(box.scrollTop >= end - 8, `${ON}: ${box.scrollTop} of ${end}, the pointer still`).to.equal(true);
    await settle();
    await sendMouse({ type: 'up' });
    await settle();
    expect([...host.querySelectorAll('li')].findIndex((item) => item.id === 'n0') >= 27, ON).to.equal(true);
  });

  it('a held item scrolls into view as the keys move it', async () => {
    const many = Array.from({ length: 30 }, (_, i) => row(`n${i}`)).join('');
    await mount(`<div id="box" style="block-size:200px;overflow:auto"><vera-sortable-list><ul>${many}</ul></vera-sortable-list></div>`);
    handle('n0').click();
    expect($('#box').scrollTop, `${ON}: CONTROL`).to.equal(0);
    await sendKeys({ press: 'End' });
    await settle();
    const item = $('#n0').getBoundingClientRect();
    expect(item.bottom <= $('#box').getBoundingClientRect().bottom + 1 && item.top >= $('#box').getBoundingClientRect().top - 1, ON).to.equal(true);
    await sendKeys({ press: 'Escape' });
  });

  it('a page\'s own touch-action on buttons does not stop a touch drag', async () => {
    const style = document.head.appendChild(document.createElement('style'));
    style.textContent = 'button{touch-action:manipulation}';
    await mount(`<button id="plain">plain</button><vera-sortable-list data-vera-look="none">${FOUR}</vera-sortable-list>`);
    expect(getComputedStyle($('#plain')).touchAction, `${ON}: CONTROL`).to.equal('manipulation');
    expect(getComputedStyle(handle('Milk')).touchAction, ON).to.equal('none');
    style.remove();
  });

  it('the look: targets of 24px, reduced motion, hidden, and none at all', async () => {
    await mount(`<div style="font-size:8px"><vera-sortable-list>${FOUR}</vera-sortable-list></div>`);
    const box = handle('Milk').getBoundingClientRect();
    expect(Math.min(box.width, box.height) >= 23.99, `${ON}: ${box.width}x${box.height}`).to.equal(true);
    handle('Milk').click();
    const duration = () => getComputedStyle($('#Bread')).transitionDuration;
    expect(duration(), `${ON}: CONTROL`).to.equal('0.16s');
    await emulateMedia({ reducedMotion: 'reduce' });
    expect(duration(), ON).to.equal('0s');
    await emulateMedia({ reducedMotion: 'no-preference' });
    expect(getComputedStyle($('#Milk')).outlineStyle, ON).to.equal('solid');
    handle('Eggs').hidden = true;
    expect(getComputedStyle(handle('Eggs')).display, ON).to.equal('none');
    expect(getComputedStyle($('ul')).listStyleType, `${ON}: CONTROL, the look is on`).to.equal('none');
    host.setAttribute('data-vera-look', 'none');
    expect(getComputedStyle($('ul')).listStyleType, ON).to.not.equal('none');
  });

  it('axe finds nothing, at rest and held (CONTROL: it reports a handle with no name)', async () => {
    const violations = async () => (await globalThis.axe.run(fixture, { resultTypes: ['violations'], rules: { region: { enabled: false } } })).violations.map((found) => found.id);
    await mount();
    expect(await violations(), ON).to.deep.equal([]);
    handle('Milk').click();
    await settle();
    expect(await violations(), `${ON}: held`).to.deep.equal([]);
    handle('Eggs').removeAttribute('aria-label');
    expect(await violations(), `${ON}: CONTROL`).to.include('button-name');
  });
});
