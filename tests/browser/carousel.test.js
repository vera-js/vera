/**
 * **<vera-carousel> in the three engines**: pages from real layout, the author's buttons, quick presses, right to left, a change of size,
 * what is said and how often, and no key or button taken from what is inside a slide.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import '../../packages/components/carousel/dist/development/vera-carousel.js';
import { ON } from './engine.js';
import { frames, until } from './until.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const said = () => [...document.querySelectorAll('[data-vera-announce] > div')].map((node) => node.textContent);

let box;
let host;
let list;
let changes;
const part = (name) => host.querySelector(`:scope > [data-vera-part="${name}"]`);
const current = () => [...part('pages').children].findIndex((button) => button.getAttribute('aria-current') === 'true');
const place = async (attributes = '', slides = 4, style = '') => {
  box.innerHTML = `<vera-carousel aria-label="C" ${attributes} style="display:block;inline-size:200px;${style}">
    <ul>${Array.from({ length: slides }, (_, i) => `<li style="block-size:40px"><a href="#${i}">${i}</a></li>`).join('')}</ul>
    <button type="button" data-vera-part="previous" hidden>P</button><button type="button" data-vera-part="next" hidden>N</button>
    <div data-vera-part="pages"></div></vera-carousel>`;
  host = box.firstElementChild;
  list = host.querySelector('ul');
  await until(() => list.hasAttribute('data-vera-carousel-slides'), 'the list to be served', 4000);
  /** The observers' first reading is in, so it is no news later. */
  await wait(300);
};
beforeEach(() => {
  changes = [];
  box = document.body.appendChild(document.createElement('div'));
  box.addEventListener('carouselchange', (event) => changes.push([event.detail.index, event.detail.pages, event.detail.reason]));
});
afterEach(() => {
  box.remove();
  for (const live of document.querySelectorAll('[data-vera-announce]')) live.replaceChildren();
});

it('next and previous go a page, the change is fired and said once, and the end is aria-disabled and keeps focus', async () => {
  await place();
  /** A message replaces the one before it, so each is counted as it comes. */
  const heard = [];
  const ear = new MutationObserver((records) => {
    for (const { target, addedNodes } of records) if (target.hasAttribute?.('data-vera-announce')) heard.push(...[...addedNodes].map((node) => node.textContent));
  });
  ear.observe(document.body, { childList: true, subtree: true });
  expect([part('previous').hidden, part('next').hidden], 'shown').to.deep.equal([false, false]);
  expect(part('previous').getAttribute('aria-disabled')).to.equal('true');
  expect(part('next').hasAttribute('aria-disabled'), 'CONTROL').to.equal(false);
  part('next').click();
  await until(() => changes.length === 1, 'the change', 4000);
  expect(changes).to.deep.equal([[1, 4, 'button']]);
  expect(Math.round(list.scrollLeft)).to.equal(200);
  await until(() => said().includes('Page 2 of 4'), 'it to be said', 4000);
  part('next').focus();
  part('next').click();
  part('next').click();
  await until(() => current() === 3, 'two quick presses, from where the first was going', 4000);
  await until(() => said().includes('Page 4 of 4'), 'the change to be said', 4000);
  expect(changes).to.deep.equal([[1, 4, 'button'], [3, 4, 'button']]);
  expect(part('next').getAttribute('aria-disabled')).to.equal('true');
  expect(document.activeElement === part('next'), 'focus').to.equal(true);
  part('next').click();
  part('previous').click();
  await until(() => said().includes('Page 3 of 4'), 'the page before the last', 4000);
  expect(changes.slice(2), 'the press at the end changed nothing').to.deep.equal([[2, 4, 'button']]);
  ear.disconnect();
  expect(heard, 'each once').to.deep.equal(['Page 2 of 4', 'Page 4 of 4', 'Page 3 of 4']);
});

it('rewind goes round both ways', async () => {
  await place('rewind');
  part('previous').click();
  await until(() => current() === 3, 'the last', 4000);
  part('next').click();
  await until(() => current() === 0, 'the first', 4000);
});

it('a page button, goTo and the user\'s own scroll each say why; goTo is not said', async () => {
  await place('page-label="Screen {n} of {count}"');
  expect(part('pages').children[1].getAttribute('aria-label')).to.equal('Screen 2 of 4');
  part('pages').children[2].click();
  await until(() => changes.length === 1, 'the button', 4000);
  host.goTo(0);
  await until(() => changes.length === 2, 'goTo', 4000);
  list.scrollLeft = 200;
  await until(() => changes.length === 3, 'the scroll', 4000);
  expect(changes).to.deep.equal([[2, 4, 'button'], [0, 4, 'script'], [1, 4, 'scroll']]);
  await until(() => said().includes('Screen 2 of 4'), 'the scroll to be said', 4000);
  expect(said()).to.not.include('Screen 1 of 4');
});

it('the page dot follows a hand\'s scroll before it comes to rest; the change is still fired and said once (CONTROL: the first dot before it)', async () => {
  await place();
  expect(current(), 'CONTROL').to.equal(0);
  list.scrollLeft = 200;
  /** Three frames is well under the 150 ms the rest takes, so nothing has been fired or said yet. */
  await frames(3);
  expect([current(), changes.length], 'the dot followed the scroll before rest').to.deep.equal([1, 0]);
  await until(() => changes.length === 1, 'the rest', 4000);
  /** The saying follows the event, so by then a second change would have been fired. */
  await until(() => said().includes('Page 2 of 4'), 'it to be said', 4000);
  expect(changes).to.deep.equal([[1, 4, 'scroll']]);
});

it('the dot follows a hand on the axis the list snaps on now, when it changed since the last rest without a change of size (CONTROL: across, the first dot)', async () => {
  await place();
  expect(current(), 'CONTROL').to.equal(0);
  /** The same 200 by 40 box, so no resize is observed: only the snap axis and the slides' places change. Its first call is the observe. */
  let resizes = -1;
  const watch = new ResizeObserver(() => resizes++);
  watch.observe(list);
  await frames(2);
  list.style.cssText = 'display:flex;flex-direction:column;overflow-x:hidden;overflow-y:auto;scroll-snap-type:y mandatory;block-size:40px;inline-size:200px';
  /** A sentinel observed now: every observer's notices are delivered in one pass of the next rendering update, so once
   * the sentinel's first notice has come, a change of the list's size would have been counted too. */
  const probe = document.body.appendChild(document.createElement('div'));
  let noticed = false;
  const sentinel = new ResizeObserver(() => (noticed = true));
  sentinel.observe(probe);
  await until(() => noticed, 'the sentinel', 4000);
  sentinel.disconnect();
  probe.remove();
  watch.disconnect();
  expect(resizes, 'the flip changed no size, so only a measure at the gesture can know it').to.equal(0);
  list.scrollTop = 40;
  await frames(3);
  expect([current(), changes.length], 'the dot followed the scroll down, before rest').to.deep.equal([1, 0]);
  await until(() => changes.length === 1, 'the rest', 4000);
  expect(changes).to.deep.equal([[1, 4, 'scroll']]);
});

it('a press moves its dot to the page it goes to at once, before its smooth scroll arrives (CONTROL: the first dot before it)', async () => {
  await place();
  expect(current(), 'CONTROL').to.equal(0);
  part('pages').children[3].click();
  await frames(3);
  expect([current(), changes.length], 'the press\'s dot, at once').to.deep.equal([3, 0]);
  await until(() => changes.length === 1, 'the press to arrive', 4000);
  expect([current(), changes], 'at rest').to.deep.equal([3, [[3, 4, 'button']]]);
});

it('snapped on y by the page, next goes down to the second slide and a page button to the last (CONTROL: across, it goes across)', async () => {
  await place('', 4, '');
  list.style.cssText = 'display:flex;flex-direction:column;overflow-x:hidden;overflow-y:auto;scroll-snap-type:y mandatory;block-size:40px';
  await wait(300);
  /** The dot moves at the press, before the smooth scroll arrives: a position is read once the change fires, at rest. */
  part('next').click();
  await until(() => changes.length === 1, 'the second page, at rest', 4000);
  expect(current()).to.equal(1);
  expect([list.scrollTop, list.scrollLeft]).to.deep.equal([40, 0]);
  part('pages').children[3].click();
  await until(() => changes.length === 2, 'the last page, at rest', 4000);
  expect(current()).to.equal(3);
  expect(list.children[3].getBoundingClientRect().top).to.be.closeTo(list.getBoundingClientRect().top, 1);
  await place();
  changes = [];
  part('next').click();
  await until(() => changes.length === 1, 'CONTROL: the second page across, at rest', 4000);
  expect([list.scrollTop, list.scrollLeft], 'CONTROL').to.deep.equal([0, 200]);
});

it('page-label speaks the page\'s numerals and its plural forms (CONTROL: English by default)', async () => {
  await place('page-label="Seite {n} von {count}" page-label-other="Seite {n} von {count} Seiten" lang="de"');
  expect(part('pages').children[1].getAttribute('aria-label')).to.equal('Seite 2 von 4 Seiten');
  await place('page-label="صفحة {n} من {count}" lang="ar-EG"');
  expect(part('pages').children[1].getAttribute('aria-label')).to.equal('صفحة ٢ من ٤');
  await place();
  expect(part('pages').children[1].getAttribute('aria-label'), 'CONTROL').to.equal('Page 2 of 4');
});

it('right to left, next goes to the second slide', async () => {
  await place('dir="rtl"');
  part('next').click();
  await until(() => changes.length === 1 && current() === 1, 'the second page, at rest', 4000);
  const slide = list.children[1].getBoundingClientRect();
  expect(slide.left).to.be.closeTo(list.getBoundingClientRect().left, 1);
});

it('several in view: fewer pages, nothing inert (CONTROL: one at a time, the others are, and never the one with focus)', async () => {
  await place('', 4, '--vera-carousel-slide:40%');
  expect(part('pages').childElementCount).to.equal(2);
  expect(list.querySelectorAll('[inert]').length).to.equal(0);
  await place();
  expect([...list.children].map((slide) => slide.inert), 'CONTROL').to.deep.equal([false, true, true, true]);
  list.children[0].querySelector('a').focus();
  part('next').click();
  await until(() => changes.length === 1 && current() === 1, 'the second, at rest', 4000);
  expect([...list.children].map((slide) => slide.inert), 'the first holds focus').to.deep.equal([false, false, true, true]);
});

it('a change of size or a slide added changes the pages and fires nothing', async () => {
  await place();
  host.style.inlineSize = '300px';
  await wait(400);
  list.append(list.lastElementChild.cloneNode(true));
  await until(() => part('pages').childElementCount === 5, 'the fifth page', 4000);
  part('next').click();
  await until(() => said().includes('Page 2 of 5'), 'CONTROL: a press fires', 4000);
  expect(changes, 'the press alone').to.deep.equal([[1, 5, 'button']]);
});

it('hidden at first (a tab panel), it works once it is shown; one page hides the buttons', async () => {
  /** By its own style: the block this row's helper writes would win over `hidden`. */
  await place('', 4, 'display:none');
  expect(part('next').hidden, 'CONTROL: nothing to turn').to.equal(true);
  host.style.display = 'block';
  await until(() => !part('next').hidden, 'the buttons', 4000);
  expect(part('pages').childElementCount).to.equal(4);
  expect(changes).to.deep.equal([]);
});

it('a control inside a slide keeps its keys, and its parts named next and previous are its own', async () => {
  await place();
  list.firstElementChild.insertAdjacentHTML('beforeend', '<input id="text" value="abc"><button type="button" data-vera-part="next" id="inner">x</button>');
  list.append(list.lastElementChild.cloneNode(true));
  await until(() => part('pages').childElementCount === 5, 'the list to be read again', 4000);
  const input = list.querySelector('#text');
  input.focus();
  input.setSelectionRange(0, 0);
  await sendKeys({ press: 'ArrowRight' });
  expect(input.selectionStart).to.equal(1);
  list.querySelector('#inner').click();
  part('next').click();
  await until(() => said().includes('Page 2 of 5'), 'CONTROL: the host\'s own turns the page', 4000);
  expect(changes, 'one page, from the first').to.deep.equal([[1, 5, 'button']]);
});

it('page dots are 24px targets, hidden wins, and when it leaves what it wrote is gone', async () => {
  await place();
  for (const button of part('pages').children) {
    const { width, height } = button.getBoundingClientRect();
    expect(Math.min(width, height)).to.be.at.least(24);
  }
  expect(getComputedStyle(list).display, 'CONTROL').to.equal('flex');
  list.hidden = true;
  expect(getComputedStyle(list).display).to.equal('none');
  list.hidden = false;
  const pages = part('pages');
  const next = part('next');
  host.remove();
  await until(() => pages.childElementCount === 0, 'the page buttons to go', 4000);
  expect([list.querySelectorAll('[inert]').length, list.hasAttribute('role'), next.hidden]).to.deep.equal([0, false, true]);
});

it('inside a scaled box next goes to the same place (CONTROL: at scale 1)', async () => {
  for (const scale of [1, 0.5, 2]) {
    await place('', 4, `transform:scale(${scale})`);
    changes = [];
    expect(part('pages').childElementCount, `${ON}: pages at ${scale}`).to.equal(4);
    part('next').click();
    await until(() => changes.length === 1 && current() === 1, `the second page at ${scale}, at rest`, 4000);
    expect(Math.round(list.scrollLeft), `${ON}: at ${scale}`).to.equal(200);
  }
});

it('a hand on the list during a button\'s scroll makes the rest the user\'s (CONTROL: without it the reason is button)', async () => {
  await place();
  part('next').click();
  await until(() => changes.length === 1, 'CONTROL', 4000);
  expect(changes[0][2], 'CONTROL').to.equal('button');
  part('next').click();
  list.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaX: 1 }));
  await until(() => changes.length === 2, 'the second change', 4000);
  expect(changes[1][2]).to.equal('scroll');
});

it('a change of size just before the user\'s own scroll does not silence it (CONTROL: alone it fires nothing)', async () => {
  await place();
  host.style.inlineSize = '260px';
  await wait(400);
  expect(changes, 'CONTROL').to.deep.equal([]);
  host.style.inlineSize = '200px';
  await wait(50);
  list.dispatchEvent(new WheelEvent('wheel', { bubbles: true, deltaX: 1 }));
  list.scrollLeft = 400;
  await until(() => changes.length === 1, 'the change', 4000);
  expect(changes[0]).to.deep.equal([2, 4, 'scroll']);
});

it('an aria-disabled the page served on a button is back when the element leaves', async () => {
  box.innerHTML = '<vera-carousel aria-label="C" style="display:block;inline-size:200px"><ul><li>1</li><li>2</li></ul><button type="button" data-vera-part="next" aria-disabled="true" hidden>N</button></vera-carousel>';
  host = box.firstElementChild;
  const next = part('next');
  await until(() => next.getAttribute('aria-disabled') === null, 'CONTROL: the element took it off', 4000);
  host.remove();
  await until(() => next.getAttribute('aria-disabled') === 'true', 'the served one', 4000);
});

it('a role the page wrote since stays when the element leaves (CONTROL: ours goes)', async () => {
  await place();
  expect([host.getAttribute('role'), list.getAttribute('role')], 'CONTROL').to.deep.equal(['group', 'list']);
  list.setAttribute('role', 'listbox');
  host.remove();
  await until(() => !host.hasAttribute('role'), 'CONTROL: the one that is ours to go', 4000);
  expect(list.getAttribute('role')).to.equal('listbox');
});

it('what the page writes on a button meanwhile is left there (CONTROL: the other is as it was served)', async () => {
  await place();
  const [previous, next] = [part('previous'), part('next')];
  next.setAttribute('aria-disabled', 'false');
  next.hidden = true;
  host.remove();
  await until(() => previous.hidden && !previous.hasAttribute('aria-disabled'), 'CONTROL', 4000);
  expect([next.hidden, next.getAttribute('aria-disabled')]).to.deep.equal([true, 'false']);
});

it('a button the page hides stays hidden when the page turns (CONTROL: it was shown)', async () => {
  await place();
  expect(part('previous').hidden, 'CONTROL').to.equal(false);
  part('previous').hidden = true;
  part('next').click();
  await until(() => changes.length === 1, 'the change', 4000);
  expect(part('previous').hidden).to.equal(true);
});

it('a press is told whatever changes size while it scrolls: a height, a width, a slide more', async () => {
  for (const [what, change] of [
    ['a height', () => (list.style.blockSize = '90px')],
    ['a width', () => (host.style.inlineSize = '180px')],
    ['a slide more', () => list.append(document.createElement('li'))],
  ]) {
    changes = [];
    await place();
    part('next').click();
    /** Once it is on its way. */
    await until(() => list.scrollLeft > 0, `${ON}: ${what}: CONTROL, it scrolls`, 2000);
    change();
    await until(() => changes.length > 0, `${ON}: ${what}: the change`, 4000);
    expect([changes.length, changes[0][0], changes[0][2]], `${ON}: ${what}`).to.deep.equal([1, 1, 'button']);
  }
});

it('a press before the observer has read the list for the first time is told too', async () => {
  box.innerHTML = `<vera-carousel aria-label="C" style="display:block;inline-size:200px"><ul><li style="block-size:40px">0</li><li>1</li><li>2</li></ul><button type="button" data-vera-part="next" hidden>N</button></vera-carousel>`;
  host = box.firstElementChild;
  list = host.querySelector('ul');
  /** Asked at each microtask, so no frame has come between. */
  for (let i = 0; i < 1000 && !list.hasAttribute('data-vera-carousel-slides'); i++) await Promise.resolve();
  if (!list.hasAttribute('data-vera-carousel-slides')) await until(() => list.hasAttribute('data-vera-carousel-slides'), 'the list to be served', 4000);
  part('next').click();
  await until(() => changes.length > 0, `${ON}: the change`, 4000);
  expect(changes, ON).to.deep.equal([[1, 3, 'button']]);
});

it('a scroll by hand is told when a slide is put at the end meanwhile; a hand that did not scroll leaves a change of slides quiet (CONTROL)', async () => {
  for (const scrolls of [true, false]) {
    changes = [];
    await place();
    list.dispatchEvent(new Event('wheel'));
    if (scrolls) {
      list.scrollTo({ left: 200, behavior: 'smooth' });
      await until(() => list.scrollLeft > 0, `${ON}: CONTROL, it scrolls`, 2000);
    }
    list.append(document.createElement('li'));
    await until(() => part('pages').childElementCount === 5, `${ON}: the fifth page`, 4000);
    /**
     * The hand's change is told once its scroll has been still for the component's own stillness time, which under a full
     * run's load can land after the fifth page does (WebKit read [] once, then timed out at 4 s waiting for it, both
     * 2026-12-06): a loaded smooth scroll can itself outlast a fixed wait. So the row waits for the scroll to come to
     * REST first (the same position over three frames, an event, not a time), and only then gives the change its 4 s.
     */
    if (scrolls) {
      for (let last = list.scrollLeft, same = 0, seen = 0; same < 3; seen++) {
        if (seen > 600) throw new Error(`${ON}: the hand's scroll never came to rest in 600 frames`);
        await frames(1);
        same = list.scrollLeft === last ? same + 1 : 0;
        last = list.scrollLeft;
      }
      await until(() => changes.length > 0, `${ON}: the hand's change, after its scroll came to rest`, 4000);
    }
    expect(changes, `${ON}: ${scrolls ? 'scrolled' : 'CONTROL'}`).to.deep.equal(scrolls ? [[1, 5, 'scroll']] : []);
  }
});

/** The list has not moved for longer than the component's own stillness time, so its news, if any, is out. */
const atRest = async () => {
  for (let last = '', since = performance.now(); performance.now() - since < 500; ) {
    await frames(1);
    const now = `${list.scrollLeft} ${list.scrollTop}`;
    if (now === last) continue;
    last = now;
    since = performance.now();
  }
};
/** Served afresh, still at `page`, with nothing told yet. */
const startAt = async (page, slides = 4, style = '') => {
  await place('', slides, style);
  if (page > 0) {
    host.goTo(page);
    await until(() => changes.length === 1, `${ON}: CONTROL, at page ${page}`, 4000);
  }
  await atRest();
  changes.length = 0;
};
const hand = () => list.dispatchEvent(new Event('wheel'));
const slide = () => document.createElement('li');
const swipe = (left) => list.scrollTo({ left, behavior: 'smooth' });

/** Each is told once: the whole list of changes is read, so a change told twice fails as one never told does. */
for (const [what, from, act, told] of [
  ['CONTROL: no slide more', 0, () => (hand(), swipe(200)), [[1, 4, 'scroll']]],
  ['in the same task', 0, () => (hand(), list.append(slide()), swipe(200)), [[1, 5, 'scroll']]],
  ['50 ms before the scroll', 0, async () => (hand(), list.append(slide()), await wait(50), swipe(200)), [[1, 5, 'scroll']]],
  ['from the second page', 1, () => (hand(), list.append(slide()), swipe(400)), [[2, 5, 'scroll']]],
  ['twice, a rest between', 0, async () => (hand(), list.append(slide()), swipe(200), await atRest(), hand(), list.append(slide()), swipe(400)), [[1, 5, 'scroll'], [2, 6, 'scroll']]],
])
  it(`a scroll that starts with a slide put at the end is told once: ${what}`, async () => {
    await startAt(from);
    await act();
    await atRest();
    expect({ changes, left: Math.round(list.scrollLeft) }, ON).to.deep.equal({ changes: told, left: told[told.length - 1][0] * 200 });
  });

it('a scroll that stalls before halfway is told once when a slide is put at the end in the stall', async () => {
  await startAt(0);
  /** With no snapping the list can stand between two pages. */
  list.style.scrollSnapType = 'none';
  hand();
  list.scrollLeft = 60;
  await atRest();
  expect([Math.round(list.scrollLeft), changes], `${ON}: CONTROL, it stands at 60 and nothing is told`).to.deep.equal([60, []]);
  list.append(slide());
  swipe(200);
  await atRest();
  expect(changes, ON).to.deep.equal([[1, 5, 'scroll']]);
});

/** Several to a view, so the last page is held back by the end of the list: 100 px slides in 250. */
const SEVERAL = 'inline-size:250px;--vera-carousel-slide:100px';
/** The engine's own move after a change is nobody's news. `moves`: the page shown is another one after it, so the row could have told it. */
for (const [what, from, change, moves, slides, style] of [
  ['a slide at the end', 1, () => list.append(slide()), false],
  ['a slide at the start', 1, () => list.prepend(slide()), true],
  ['the last slide, shown, goes', 3, () => list.lastElementChild.remove(), true],
  ['the first slide goes', 2, () => list.firstElementChild.remove(), true],
  ['the slide shown is another node', 1, () => list.children[1].replaceWith(slide()), false],
  ['narrower', 2, () => (host.style.inlineSize = '140px'), false],
  ['a slide at the end of a last page the end held back', 2, () => list.append(slide()), null, 5, SEVERAL],
  ['the slides after the one shown go, and the end pulls it back', 2, () => [...list.children].slice(4).forEach((each) => each.remove()), true, 8, SEVERAL],
  ['the direction turns, with a slide more', 2, () => (list.append(slide()), host.setAttribute('dir', 'rtl')), null],
  ['the axis turns, with a slide more', 2, () => ((list.style.cssText = 'display:flex;flex-direction:column;overflow-x:hidden;overflow-y:auto;scroll-snap-type:y mandatory;block-size:40px'), list.append(slide())), true],
])
  it(`a hand that does not scroll leaves this quiet: ${what}`, async () => {
    await startAt(from, slides, style);
    const [page, left] = [current(), list.scrollLeft];
    expect(page, `${ON}: CONTROL, where it starts`).to.equal(from);
    hand();
    change();
    await atRest();
    expect(changes, `${ON}: ${left} to ${list.scrollLeft}, page ${page} to ${current()}`).to.deep.equal([]);
    /** `null`: the engines differ in where they leave it, so only the silence is asked. */
    if (moves !== null) expect(current() !== page, `${ON}: CONTROL, page ${page} to ${current()}`).to.equal(moves);
  });

/** The direction does not move a list that scrolls down, so a scroll that starts with a turn of it is somebody's. */
for (const [what, scrolls, told] of [
  ['a hand\'s scroll that starts with it is told once', true, [[2, 4, 'scroll']]],
  ['with a hand that does not scroll it is quiet', false, []],
])
  it(`the direction of a vertical carousel turns: ${what}`, async () => {
    await place();
    list.style.cssText = 'display:flex;flex-direction:column;overflow-x:hidden;overflow-y:auto;scroll-snap-type:y mandatory;block-size:40px';
    await wait(300);
    host.goTo(1);
    await until(() => changes.length === 1, `${ON}: CONTROL, at page 1`, 4000);
    await atRest();
    expect([Math.round(list.scrollTop), changes], `${ON}: CONTROL, it scrolls down`).to.deep.equal([40, [[1, 4, 'script']]]);
    changes.length = 0;
    hand();
    host.setAttribute('dir', 'rtl');
    if (scrolls) list.scrollTo({ top: 80, behavior: 'smooth' });
    await atRest();
    expect(getComputedStyle(list).direction, `${ON}: CONTROL, it turned`).to.equal('rtl');
    expect([changes, Math.round(list.scrollTop)], ON).to.deep.equal([told, scrolls ? 80 : 40]);
  });

it('a press whose scroll starts late is told once, as the button\'s; one the page never lets scroll ends, and the next press works', async () => {
  await place();
  const scroll = (to) => Element.prototype.scrollTo.call(list, to);
  let held = null;
  list.scrollTo = (to) => (held = to);
  part('next').click();
  expect(held !== null, `${ON}: CONTROL, the scroll is held back`).to.equal(true);
  /** Later than one time of stillness, and within the patience. */
  setTimeout(() => scroll(held), 400);
  await until(() => changes.length > 0, `${ON}: the change`, 4000);
  expect(changes, ON).to.deep.equal([[1, 4, 'button']]);

  held = null;
  part('next').click();
  expect(held !== null, `${ON}: CONTROL, held again`).to.equal(true);
  /** Never let go: past the patience the press is forgotten, so this one goes to the next page and not to the one after it. */
  const last = performance.now();
  await until(() => performance.now() - last > 1400, 'the patience is over', 3000);
  delete list.scrollTo;
  part('next').click();
  await until(() => changes.length > 1, `${ON}: the next press`, 4000);
  expect(changes.slice(1), ON).to.deep.equal([[2, 4, 'button']]);
});

/** At page `from`, with every scroll by a button held back; says whether one was. */
const hold = async (from) => {
  await place();
  if (from > 0) {
    host.goTo(from);
    await until(() => changes.length === 1, `${ON}: CONTROL, at page ${from}`, 4000);
  }
  changes = [];
  let held = false;
  list.scrollTo = () => (held = true);
  return () => held;
};
/** A scroll event now and then, so the patience is not over while this is read. */
const keep = () => setInterval(() => list.dispatchEvent(new Event('scroll')), 400);

it('a slide more while a press is waited for: its page button is there at once', async () => {
  const held = await hold(0);
  part('next').click();
  expect(held(), `${ON}: CONTROL, held`).to.equal(true);
  const kept = keep();
  try {
    list.append(document.createElement('li'));
    await until(() => part('pages').childElementCount === 5, `${ON}: a fifth page button while it waits`, 3000);
  } finally {
    clearInterval(kept);
  }
});

it('the last slide goes while a press is waited for: its dot stays the press\'s, the rest is the last page left', async () => {
  const held = await hold(3);
  part('pages').children[0].click();
  expect(held(), `${ON}: CONTROL, held`).to.equal(true);
  const kept = keep();
  try {
    list.lastElementChild.remove();
    await until(() => part('pages').childElementCount === 3, `${ON}: a page button fewer while it waits`, 3000);
    /** A press's dot is its target from the press on; what the list itself shows, next turned off and the last slide not inert, is its own. */
    expect([current(), part('next').getAttribute('aria-disabled'), list.lastElementChild.hasAttribute('inert')], `${ON}: the press's dot; the last page shown`).to.deep.equal([0, 'true', false]);
  } finally {
    clearInterval(kept);
  }
});

it('a press whose page went is not waited for: the next one goes from the page shown', async () => {
  const held = await hold(2);
  part('next').click();
  expect(held(), `${ON}: CONTROL, held`).to.equal(true);
  list.lastElementChild.remove();
  await until(() => part('pages').childElementCount === 3, `${ON}: three pages`, 3000);
  delete list.scrollTo;
  part('previous').click();
  await until(() => changes.length > 0, `${ON}: the page before`, 2000);
  expect(changes, `${ON}: from the page shown, not from the one that went`).to.deep.equal([[1, 3, 'button']]);
});
