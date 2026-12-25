/**
 * **The plain alert (`@vera-components/alert/plain`) in the three engines**: its look held to the tag's, how one that comes later is heard, and its motion. What it writes
 * and says is `tests/alert-plain.test.mjs`'s. Correctness only.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia } from '@web/test-runner-commands';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/alert/dist/development/vera-alert.js';
import { adopt } from '../../packages/components/alert/dist/development/vera-alert-plain.js';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

const LINK = `<link rel="stylesheet" href="${new URL('../../packages/components/alert/dist/vera-alert.css', import.meta.url).href}">`;
document.head.insertAdjacentHTML('beforeend', LINK);
await new Promise((resolve, reject) => {
  document.head.lastElementChild.addEventListener('load', resolve);
  document.head.lastElementChild.addEventListener('error', reject);
});

const mount = async (inner) => {
  const wrap = document.createElement('div');
  wrap.innerHTML = inner;
  document.body.append(wrap);
  flush();
  await Promise.resolve();
  flush();
  return wrap;
};

const CLOSE = '<button type="button" data-vera-part="close" aria-label="Dismiss">×</button>';
const BODY = (words) => `<h3>${words}</h3><p>Text</p>${CLOSE}`;
const said = () => [...document.querySelectorAll('[data-vera-announce="polite"] > *')].map((line) => line.textContent);
const hears = (words) => until(() => said().includes(words), () => `${ON}: "${words}", of ${JSON.stringify(said())}`, 4000);
/** A sentinel for an absence: what is said after it is in the live region after it. */
const sentinel = async (words) => {
  await mount(`<div data-vera-alert>${words}</div>`);
  await hears(words);
};
const word = (node) => getComputedStyle(node, '::before').content;
const heardOf = (box) => until(() => box.getAttribute('role') === 'group', `${ON}: the alert is heard`, 4000);

afterEach(async () => {
  for (const node of [...document.body.children]) if (node.localName === 'div' && !node.hasAttribute('data-vera-announce')) node.remove();
  await emulateMedia({ reducedMotion: null });
});

describe('the plain alert', () => {
  it('looks as the tag does, in each variant, and its word is in the heading', async () => {
    const seen = new Set();
    for (const variant of ['', 'info', 'success', 'warning', 'danger']) {
      const wrap = await mount(`<vera-alert variant="${variant}" announce="none">${BODY('A')}</vera-alert><div data-vera-alert data-vera-variant="${variant}" data-vera-say="none">${BODY('A')}</div>`);
      const [tag, plain] = wrap.children;
      await heardOf(plain);
      const look = (box) => {
        const style = getComputedStyle(box);
        return ['display', 'padding', 'borderInlineStart', 'borderTopWidth', 'borderRadius', 'backgroundColor', 'color'].map((name) => style[name]).join() + getComputedStyle(box.querySelector('button')).position;
      };
      expect(look(plain), `${ON}: ${variant}`).to.equal(look(tag));
      expect(word(plain.querySelector('h3')), `${ON}: ${variant}`).to.equal(word(tag.querySelector('h3')));
      seen.add(look(plain));
    }
    expect(seen.size, `${ON}: CONTROL, they differ`).to.equal(5);
  });

  it('one added is said once, one hidden when it is shown, and a move in the page is not news', async () => {
    const wrap = await mount(`<div data-vera-alert data-vera-variant="info">${BODY('Added')}</div><div data-vera-alert hidden>${BODY('Waiting')}</div>`);
    const [added, waiting] = wrap.children;
    await hears('Information: Added Text');
    wrap.append(added);
    waiting.hidden = false;
    await hears('Waiting Text');
    await sentinel('After the move');
    expect(said().filter((line) => line.includes('Added')), ON).to.have.length(1);
  });

  it('one added comes in, and one shown again does; neither moves in a page that asks for less (CONTROL)', async () => {
    for (const reducedMotion of [null, 'reduce']) {
      await emulateMedia({ reducedMotion });
      const wrap = await mount(`<div data-vera-alert data-vera-say="none" style="--vera-alert-duration:1s">${BODY('Comes')}</div>`);
      const box = wrap.firstElementChild;
      const moves = () => Number(getComputedStyle(box).opacity) < 1;
      if (reducedMotion === null) await until(moves, `${ON}: it comes in`, 900);
      else {
        await heardOf(box);
        expect(moves(), `${ON}: CONTROL`).to.equal(false);
      }
      box.hidden = true;
      await Promise.resolve();
      box.hidden = false;
      await Promise.resolve();
      if (reducedMotion === null) await until(moves, `${ON}: shown again it comes in`, 900);
      else expect(moves(), `${ON}: CONTROL, shown again`).to.equal(false);
    }
  });

  it('closed it goes out and is hidden, and shown again it can be closed again', async () => {
    const box = (await mount(`<div data-vera-alert data-vera-say="none" style="--vera-alert-duration:.05s">${BODY('Closed')}</div>`)).firstElementChild;
    await heardOf(box);
    for (const time of ['once', 'twice']) {
      box.querySelector('button').click();
      expect(box.hasAttribute('data-vera-alert-leaving'), `${ON}: CONTROL, it goes out, ${time}`).to.equal(true);
      await until(() => box.hidden, `${ON}: hidden ${time}`, 4000);
      box.hidden = false;
      await Promise.resolve();
    }
  });

  it('in a shadow root with adopt(root) it is heard and closed (CONTROL: with no adopt, not)', async () => {
    const wrap = await mount('<section></section><section></section>');
    const [bare, adopted] = [...wrap.children].map((host) => host.attachShadow({ mode: 'open' }));
    for (const root of [bare, adopted]) root.innerHTML = LINK;
    adopt(adopted);
    adopt(adopted);
    for (const root of [bare, adopted]) root.append(Object.assign(document.createElement('p'), { innerHTML: `<span data-vera-alert data-vera-say="none" data-vera-motion="none">${CLOSE}</span>` }));
    const [no, yes] = [bare, adopted].map((root) => root.querySelector('[data-vera-alert]'));
    await heardOf(yes);
    for (const box of [no, yes]) box.querySelector('button').click();
    expect([no.hidden, yes.hidden], ON).to.deep.equal([false, true]);
  });
});
