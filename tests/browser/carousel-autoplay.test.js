/**
 * **<vera-carousel autoplay> in the three engines**: it turns by itself, waits for a real pointer, a real focus and while it is scrolled out
 * of sight, stops for good after the user's own turn, and follows the reduced motion setting. The element's own time is 3 seconds
 * at the least; those timeouts are cut to a thirtieth here, so a row that says it did not turn has watched for several.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys, sendMouse } from '@web/test-runner-commands';
import '../../packages/components/carousel/dist/development/vera-carousel.js';
import { ON } from './engine.js';
import { ever, until } from './until.js';

const { setTimeout: later } = window;
/** Several of the shortened turns, with the scroll and the rest of each. */
const SEVERAL = 3500;

let box;
let host;
let changes;
const part = (name) => host.querySelector(`:scope > [data-vera-part="${name}"]`);
const said = () => [...document.querySelectorAll('[data-vera-announce] > div')].map((node) => node.textContent);
const middle = (node) => {
  const { left, top, width, height } = node.getBoundingClientRect();
  return [Math.round(left + width / 2), Math.round(top + height / 2)];
};
const move = (position) => sendMouse({ type: 'move', position });
const place = async (attributes = 'autoplay="3000"', style = '') => {
  box.innerHTML = `<button id="outside">o</button><vera-carousel aria-label="C" ${attributes} style="display:block;inline-size:200px;margin-block-start:80px;${style}">
    <button type="button" data-vera-part="pause" hidden>Pause</button>
    <ul>${[0, 1, 2, 3].map((i) => `<li style="block-size:40px"><a href="#${i}">${i}</a></li>`).join('')}</ul>
    <button type="button" data-vera-part="next" hidden>N</button><div data-vera-part="pages"></div></vera-carousel>`;
  host = box.querySelector('vera-carousel');
  await until(() => host.querySelector('ul').hasAttribute('data-vera-carousel-slides') && !part('next').hidden, `${ON}: the list to be served`, 4000);
};
/** It turned by itself at least once more. */
const plays = (what) => {
  const before = changes.length;
  return until(() => changes.length > before && changes.at(-1)[1] === 'autoplay', () => `${ON}: ${what}: a turn by itself, after ${JSON.stringify(changes)}`, 6000);
};
/** One turn may have been under way; there is no second. */
const waits = async (what) => {
  const before = changes.length;
  expect(await ever(() => changes.length > before + 1, SEVERAL), `${ON}: ${what}: it did not turn`).to.equal(false);
};
beforeEach(async () => {
  window.setTimeout = (run, ms, ...rest) => later.call(window, run, ms === 3000 || ms === 600000 ? ms / 30 : ms, ...rest);
  changes = [];
  box = document.body.appendChild(document.createElement('div'));
  box.addEventListener('carouselchange', ({ detail }) => changes.push([detail.index, detail.reason]));
  await move([1, 1]);
});
afterEach(async () => {
  window.setTimeout = later;
  box.remove();
  for (const live of document.querySelectorAll('[data-vera-announce]')) live.replaceChildren();
  await emulateMedia({ reducedMotion: 'no-preference' });
});

it('it turns by itself, page after page and round, saying nothing (CONTROL: without the attribute it stands)', async function () {
  this.timeout(30000);
  await place('');
  await waits('CONTROL');
  expect([part('pause').hidden, changes], `${ON}: CONTROL`).to.deep.equal([true, []]);
  await place();
  await until(() => changes.length >= 5, () => `${ON}: five turns, not ${JSON.stringify(changes)}`, 20000);
  expect(changes.slice(0, 5), ON).to.deep.equal([1, 2, 3, 0, 1].map((index) => [index, 'autoplay']));
  expect(said().join(''), `${ON}: nothing said`).to.equal('');
  expect(part('pause').hidden, `${ON}: the button is shown`).to.equal(false);
});

it('it waits under the pointer and goes on when it leaves (CONTROL)', async function () {
  this.timeout(30000);
  await place();
  await plays('CONTROL');
  await move(middle(host.querySelector('ul')));
  await waits('under the pointer');
  await move([1, 1]);
  await plays('the pointer gone');
});

it('it waits with the focus inside and goes on when it leaves (CONTROL)', async function () {
  this.timeout(30000);
  await place();
  await plays('CONTROL');
  part('next').focus();
  await waits('with the focus inside');
  box.querySelector('#outside').focus();
  await plays('the focus gone');
});

it('it waits while it is scrolled out of sight (CONTROL: scrolled to, it plays)', async function () {
  this.timeout(30000);
  await place('autoplay="3000"', 'margin-block-start:4000px');
  await waits('out of sight');
  expect(changes, ON).to.deep.equal([]);
  host.scrollIntoView({ block: 'center' });
  await plays('CONTROL');
  window.scrollTo(0, 0);
  await waits('out of sight again');
});

it('pause by the keyboard stops it for good; pressed again it plays, with the focus still on it', async function () {
  this.timeout(30000);
  await place();
  part('pause').focus();
  await sendKeys({ press: 'Enter' });
  await until(() => part('pause').getAttribute('aria-pressed') === 'true', `${ON}: paused`, 2000);
  box.querySelector('#outside').focus();
  await waits('paused, and the focus gone');
  part('pause').focus();
  await sendKeys({ press: 'Enter' });
  await until(() => part('pause').getAttribute('aria-pressed') === 'false', `${ON}: playing`, 2000);
  await plays('asked to');
  expect(document.activeElement === part('pause'), `${ON}: the focus stayed`).to.equal(true);
});

it("the user's own scroll or press stops it for good and is said (CONTROL: goTo does not stop it)", async function () {
  this.timeout(40000);
  /** A long time first, so nothing turns before the act, and then the short one: what was not stopped plays at once. */
  const long = 'autoplay="600000"';
  await place(long);
  host.goTo(2);
  await until(() => changes.length > 0, `${ON}: goTo's change`, 4000);
  expect(changes, ON).to.deep.equal([[2, 'script']]);
  host.setAttribute('autoplay', '3000');
  await plays('CONTROL, after goTo');
  for (const [reason, act] of [
    ['scroll', () => (host.querySelector('ul').scrollLeft = 200)],
    ['button', () => part('next').click()],
  ]) {
    await place(long);
    changes = [];
    act();
    await until(() => changes.length > 0, `${ON}: the change`, 4000);
    expect(changes[0], ON).to.deep.equal([1, reason]);
    await until(() => said().includes('Page 2 of 4'), `${ON}: it to be said`, 4000);
    expect(part('pause').getAttribute('aria-pressed'), `${ON}: ${reason}`).to.equal('true');
    host.setAttribute('autoplay', '3000');
    await waits(`after a ${reason}`);
    expect(changes.length, `${ON}: ${reason}: the one change`).to.equal(1);
  }
});

it('under reduced motion it does not play and the button is hidden, as the setting changes (CONTROL: without it, it plays)', async function () {
  this.timeout(30000);
  await emulateMedia({ reducedMotion: 'reduce' });
  await place();
  await waits('reduced motion');
  expect([part('pause').hidden, changes.length], ON).to.deep.equal([true, 0]);
  await emulateMedia({ reducedMotion: 'no-preference' });
  await plays('CONTROL');
  expect(part('pause').hidden, `${ON}: CONTROL`).to.equal(false);
  await emulateMedia({ reducedMotion: 'reduce' });
  await until(() => part('pause').hidden, `${ON}: the button to go`, 2000);
  await waits('reduced motion again');
});
