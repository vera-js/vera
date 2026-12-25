/**
 * **The plain progress (`@vera-components/progress/plain`) in the three engines**: its look held to the tag's, and how it is heard, by an animation of nothing beside
 * the look's own motion. What it writes is `tests/progress-plain.test.mjs`'s. Correctness only.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia } from '@web/test-runner-commands';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/progress/dist/development/vera-progress.js';
import { adopt } from '../../packages/components/progress/dist/development/vera-progress-plain.js';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

const LINK = `<link rel="stylesheet" href="${new URL('../../packages/components/progress/dist/vera-progress.css', import.meta.url).href}">`;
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

const AT = '--_vera-progress-at';
const angle = (bar, share) => until(() => bar.style.getPropertyValue(AT) === share, () => `${ON}: the angle ${share}, of "${bar.style.getPropertyValue(AT)}"`, 4000);
const READ = ['appearance', 'inlineSize', 'blockSize', 'borderRadius', 'backgroundColor', 'backgroundImage', 'backgroundSize', 'boxShadow', 'maskImage', 'animationName', 'animationDuration'];
const look = (bar) => {
  const style = getComputedStyle(bar);
  /** The first of a list: beside its motion the plain one has an animation of nothing, and alone where it has none. */
  return READ.map((name) => (name.startsWith('animation') ? style[name].split(', ')[0].replace('vera-progress-heard', 'none').replace(/^1ms$|^0\.001s$/, '0s') : style[name]));
};
const PAIRS = [
  ['', '', 'value="0.4"'],
  ['', '', ''],
  ['scale="lg" variant="danger"', 'data-vera-progress="lg" data-vera-variant="danger"', 'value="0.4"'],
  ['shape="circle"', 'data-vera-shape="circle"', 'value="0.4"'],
  ['shape="circle" scale="sm"', 'data-vera-progress="sm" data-vera-shape="circle"', ''],
  ['buffer="0.8"', 'data-vera-buffer="0.8"', 'value="0.4"'],
];

afterEach(async () => {
  for (const node of [...document.body.children]) if (node.localName === 'div') node.remove();
  await emulateMedia({ reducedMotion: null });
});

describe('the plain progress', () => {
  it('looks as the one in the tag does: a bar and a ring, with a value, a buffer and busy, with less motion too', async () => {
    for (const reducedMotion of [null, 'reduce']) {
      await emulateMedia({ reducedMotion });
      const seen = new Set();
      for (const [host, marks, value] of PAIRS) {
        const wrap = await mount(`<vera-progress ${host}><progress aria-label="a" ${value}></progress></vera-progress><progress aria-label="b" ${marks.includes('data-vera-progress') ? marks : `data-vera-progress ${marks}`} ${value}></progress>`);
        const [inTag, plain] = wrap.querySelectorAll('progress');
        const same = () => look(plain).join() === look(inTag).join();
        await until(same, () => `${ON}: ${host} ${value} ${reducedMotion}: ${look(plain).join()} against ${look(inTag).join()}`, 4000);
        expect(look(plain)[0], `${ON}: CONTROL, it is ours`).to.equal('none');
        seen.add(look(plain).join());
      }
      expect(seen.size, `${ON}: CONTROL, they differ`).to.equal(PAIRS.length);
    }
  });

  it('a ring added, put back, shown, or made one of a bar has its angle, and a value written as a property is followed', async () => {
    const wrap = await mount('<progress aria-label="a" value="0.25" data-vera-progress data-vera-shape="circle"></progress><section hidden><progress aria-label="b" value="0.5" data-vera-progress data-vera-shape="circle"></progress></section><progress aria-label="c" value="0.75" data-vera-progress></progress>');
    const [ring, hidden, bar] = wrap.querySelectorAll('progress');
    await angle(ring, '0.25');
    expect([hidden, bar].map((node) => node.style.getPropertyValue(AT)), ON).to.deep.equal(['', '']);
    ring.value = 0.3;
    await Promise.resolve();
    expect(ring.style.getPropertyValue(AT), `${ON}: by the end of the microtask`).to.equal('0.3');
    wrap.querySelector('section').hidden = false;
    await angle(hidden, '0.5');
    bar.setAttribute('data-vera-shape', 'circle');
    await angle(bar, '0.75');
    const copy = ring.cloneNode();
    copy.value = 0.9;
    ring.replaceWith(copy);
    await angle(copy, '0.9');
  });

  it('a busy ring turns, and is heard too: its value, when it comes, is drawn and written', async () => {
    const wrap = await mount('<i id="busy-value"></i><progress aria-label="a" data-vera-progress data-vera-shape="circle" data-vera-value-in="busy-value"></progress>');
    const ring = wrap.querySelector('progress');
    const first = getComputedStyle(ring).transform;
    await until(() => getComputedStyle(ring).transform !== first, `${ON}: it turns`, 4000);
    await angle(ring, '0');
    ring.value = 0.5;
    await angle(ring, '0.5');
    expect([getComputedStyle(ring).transform, wrap.querySelector('i').textContent.replace(/\s/g, '')], ON).to.deep.equal(['none', '50%']);
  });

  it('with data-vera-look="none" the text is written still, and the bar is the engine\'s own', async () => {
    const wrap = await mount('<i id="plain-value"></i><progress aria-label="a" value="0.5" data-vera-progress data-vera-look="none" data-vera-value-in="plain-value"></progress>');
    await until(() => wrap.querySelector('i').textContent !== '', `${ON}: the text`, 4000);
    expect(getComputedStyle(wrap.querySelector('progress')).appearance, ON).to.not.equal('none');
  });

  it('in a shadow root with adopt(root) a ring has its angle, and its text is found there (CONTROL: with no adopt, not)', async () => {
    const wrap = await mount('<section></section><section></section>');
    const [bare, adopted] = [...wrap.children].map((host) => host.attachShadow({ mode: 'open' }));
    for (const root of [bare, adopted]) root.innerHTML = LINK;
    adopt(adopted);
    adopt(adopted);
    for (const root of [bare, adopted]) root.append(Object.assign(document.createElement('p'), { innerHTML: '<i id="v"></i><progress aria-label="a" value="0.5" data-vera-progress data-vera-shape="circle" data-vera-value-in="v"></progress>' }));
    await angle(adopted.querySelector('progress'), '0.5');
    expect([adopted.querySelector('i').textContent.replace(/\s/g, ''), bare.querySelector('i').textContent], ON).to.deep.equal(['50%', '']);
  });
});
