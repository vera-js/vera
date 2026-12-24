/**
 * **<vera-toc> in the three engines**: exactly one link is current, after a jump over several, at the last short sections, under a
 * header left room by the page's own scroll-padding or scroll-margin, and while a followed link's heading cannot reach the top.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import '../../packages/components/toc/dist/development/vera-toc.js';
import { frames, until } from './until.js';

let box;
/**
 * Sections of the heights given, in a scroller 200px high, so the page's own scroll is not in it. A row works on what this answers and
 * on nothing shared: one that ran out of time goes on, and would scroll the next row's page.
 */
const place = async (heights, { scroller = '', heading = '', list = '' } = {}) => {
  const home = box;
  const ids = heights.map((_, i) => `t${i}`);
  home.innerHTML = `<vera-toc><nav aria-label="On this page" style="${list}"><ol>${ids.map((id) => `<li><a href="#${id}">${id}</a></li>`).join('')}</ol></nav></vera-toc>
    <div id="view" style="block-size:200px;overflow:auto;position:relative;${scroller}">${ids.map((id, i) => `<section style="block-size:${heights[i]}px"><h2 id="${id}" style="margin:0;block-size:20px;font-size:12px;${heading}">${id}</h2></section>`).join('')}</div>`;
  const toc = home.querySelector('vera-toc');
  const view = home.querySelector('#view');
  const current = () => [...toc.querySelectorAll('[aria-current="true"]')].map((link) => link.textContent);
  /**
   * Scrolls, and is done once the list has read the new place. It hears the scroll and reads in the frame it then asks for; heard here
   * after it, this frame's turn is after its own. A place the view is at already scrolls nothing, and has only a frame.
   */
  const scroll = async (top) => {
    const was = view.scrollTop;
    view.scrollTop = top;
    if (view.scrollTop !== was) await new Promise((resolve) => view.addEventListener('scroll', resolve, { once: true }));
    await frames(1);
  };
  /** Puts the list in again, as a page that connects it late does: its setup runs where the page is now. */
  const again = async (change = () => {}) => {
    const next = toc.nextSibling;
    toc.remove();
    await until(() => current().length === 0, 'the old mark to go', 3000);
    change();
    home.insertBefore(toc, next);
    await until(() => current().length > 0, 'a mark again', 3000);
    await frames(2);
  };
  await until(() => current().length === 1, 'the first mark', 3000);
  return { home, toc, view, current, scroll, again };
};
beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
  box.remove();
  history.replaceState(null, '', location.pathname + location.search);
});

it('one link is current: the first at the top, then each as its heading reaches the line, and after a jump over several', async () => {
  const { current, scroll } = await place([300, 300, 300, 300, 600]);
  expect(current()).to.deep.equal(['t0']);
  await scroll(290);
  expect(current(), 'not there yet').to.deep.equal(['t0']);
  await scroll(300);
  expect(current()).to.deep.equal(['t1']);
  await scroll(900);
  expect(current()).to.deep.equal(['t3']);
  await scroll(0);
  expect(current()).to.deep.equal(['t0']);
});

it('the last short sections each have their turn, and the last is current at the end', async function () {
  /** 39 places, two frames each at the most: 2.6 s at 30 frames a second. */
  this.timeout(15000);
  const { view, current, scroll } = await place([400, 60, 60, 60]);
  const seen = [];
  for (let top = 0; top <= view.scrollHeight - view.clientHeight; top += 10) {
    await scroll(top);
    expect(current()).to.have.length(1);
    if (seen.at(-1) !== current()[0]) seen.push(current()[0]);
  }
  expect(seen).to.deep.equal(['t0', 't1', 't2', 't3']);
});

for (const [name, style] of [['scroll-padding', { scroller: 'scroll-padding-top:50px' }], ['scroll-margin', { heading: 'scroll-margin-top:50px' }]])
  it(`room left by ${name} moves the line (CONTROL: without it the same place is the one before)`, async () => {
    const plain = await place([300, 300, 900]);
    await plain.scroll(255);
    expect(plain.current(), 'CONTROL').to.deep.equal(['t0']);
    const { current, scroll } = await place([300, 300, 900], style);
    await scroll(255);
    expect(current()).to.deep.equal(['t1']);
  });

it('a followed link stays current though its heading cannot reach the top, until a later scroll', async () => {
  const { toc, view, current, scroll } = await place([400, 60, 60, 60]);
  await scroll(view.scrollHeight);
  expect(current(), 'CONTROL: at the end it is the last').to.deep.equal(['t3']);
  toc.querySelector('[href="#t2"]').click();
  await until(() => current()[0] === 't2', 'the followed one', 3000);
  await new Promise((resolve) => setTimeout(resolve, 400));
  expect(current(), 'once still').to.deep.equal(['t2']);
  await scroll(0);
  expect(current()).to.deep.equal(['t0']);
});

it('a link followed by key is current too, and a new link to a later heading is served', async () => {
  const { toc, view, current, scroll } = await place([300, 300, 900]);
  toc.querySelector('[href="#t1"]').focus();
  await sendKeys({ press: 'Enter' });
  await until(() => current()[0] === 't1', 'the followed one', 3000);
  view.insertAdjacentHTML('beforeend', '<section style="block-size:500px"><h2 id="late" style="margin:0">late</h2></section>');
  toc.querySelector('ol').insertAdjacentHTML('beforeend', '<li><a href="#late">late</a></li>');
  await new Promise((resolve) => setTimeout(resolve, 400));
  await scroll(1500);
  expect(current()).to.deep.equal(['late']);
});

it('a list in a box of its own is scrolled to the current link, and the page is not', async () => {
  const { toc, scroll } = await place(Array.from({ length: 30 }, () => 300), { list: 'display:block;block-size:80px;overflow:auto' });
  const nav = toc.querySelector('nav');
  expect(nav.scrollTop, 'CONTROL').to.equal(0);
  const page = scrollY;
  await scroll(300 * 25);
  const link = toc.querySelector('[aria-current="true"]').getBoundingClientRect();
  const at = nav.getBoundingClientRect();
  expect(link.top).to.be.at.least(at.top - 1);
  expect(link.bottom).to.be.at.most(at.bottom + 1);
  expect(scrollY).to.equal(page);
});

it('its mark goes when it leaves, and links are 24px targets', async () => {
  const { toc } = await place([300, 900]);
  for (const link of toc.querySelectorAll('a')) expect(link.getBoundingClientRect().height).to.be.at.least(24);
  const link = toc.querySelector('[aria-current]');
  toc.remove();
  await until(() => !link.hasAttribute('aria-current'), 'the mark to go', 3000);
});

it('a mark the page was served with is taken over, so there is one; "page" is left (CONTROL: two before)', async () => {
  const { toc, current, again } = await place([300, 300, 900]);
  await again(() => {
    toc.querySelector('[href="#t1"]').setAttribute('aria-current', 'true');
    toc.querySelector('[href="#t2"]').setAttribute('aria-current', 'true');
    toc.querySelector('nav').insertAdjacentHTML('beforeend', '<a id="here" href="/elsewhere" aria-current="page">Here</a>');
    expect(current(), 'CONTROL').to.have.length(2);
  });
  expect(current()).to.deep.equal(['t0']);
  expect(toc.querySelector('#here').getAttribute('aria-current')).to.equal('page');
});

it('the address the page was opened at is held where its heading is in view (CONTROL), and not where it is not', async () => {
  const { home, toc, view, current, scroll, again } = await place([400, 60, 60, 60]);
  await scroll(view.scrollHeight);
  await again(() => history.replaceState(null, '', '#t2'));
  expect(current(), 'CONTROL: in view, so held, though the line says the last').to.deep.equal(['t2']);
  toc.remove();
  await scroll(0);
  home.prepend(toc);
  await until(() => current().length > 0, 'a mark again', 3000);
  await frames(2);
  expect(current()).to.deep.equal(['t0']);
});

it('an id written encoded in the address and plain in the link is the same id', async () => {
  const { toc, view, current, scroll, again } = await place([400, 60, 60, 60]);
  await scroll(view.scrollHeight);
  const link = toc.querySelector('[href="#t2"]');
  await again(() => {
    view.querySelector('#t2').id = 'a(b)';
    link.setAttribute('href', '#a(b)');
    history.replaceState(null, '', '#a%28b%29');
  });
  expect(link.hash, 'CONTROL: the two are written differently').to.not.equal(location.hash);
  expect(current()).to.deep.equal(['t2']);
});

it('a click the page canceled on the link holds nothing (CONTROL: the same click, not canceled, does)', async () => {
  const { toc, view, current, scroll } = await place([400, 60, 60, 60]);
  await scroll(view.scrollHeight);
  const link = toc.querySelector('[href="#t2"]');
  link.addEventListener('click', (event) => event.preventDefault(), { once: true });
  link.click();
  await frames(2);
  expect(current()).to.deep.equal(['t3']);
  link.click();
  await until(() => current()[0] === 't2', 'CONTROL', 3000);
});
