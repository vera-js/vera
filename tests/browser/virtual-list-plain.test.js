/**
 * **The page's own scroller as a virtual list, in the three engines**: one added later is served by the start of an animation and asks for its rows, a scroll and `scrollToIndex` bring others
 * where they belong, and `splice` keeps what is seen. The rest is the tag's rows (`virtual-list.test.js`), over the same `serve.ts`.
 */
import { expect } from '@esm-bundle/chai';
import { rangeOf, scrollToIndex, splice } from '@vera-components/virtual-list/plain';
import { ON } from './engine.js';
import { until } from './until.js';

await new Promise((resolve, reject) => {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../../packages/components/virtual-list/dist/vera-virtual-list.css', import.meta.url).href, onload: resolve, onerror: reject }));
});

let holder;
let host;
let names;
const errors = [];
addEventListener('error', (event) => errors.push(event.message));
afterEach(() => {
  holder.remove();
  expect(errors.splice(0), `${ON}: nothing thrown, and no ResizeObserver loop`).to.deep.equal([]);
});
/** Each row is three times what it is taken for, and keyed by its name. */
const draw = ({ start, end, keep }) => {
  const list = host.firstElementChild;
  const had = new Map([...list.children].map((row) => [row.id, row]));
  const want = Array.from({ length: end - start }, (_, i) => start + i);
  if (keep >= 0) want[keep < start ? 'unshift' : 'push'](keep);
  list.replaceChildren(
    ...want.map((index) => {
      const row = had.get(names[index]) ?? Object.assign(document.createElement('li'), { id: names[index], textContent: names[index] });
      row.style.blockSize = '120px';
      row.setAttribute('data-vera-index', String(index));
      return row;
    }),
  );
};
const mount = async () => {
  names = Array.from({ length: 1000 }, (_, i) => `r${i}`);
  holder = document.body.appendChild(document.createElement('div'));
  holder.innerHTML = '<div data-vera-virtual-list data-vera-count="1000" data-vera-estimate="40" aria-label="Rows" style="block-size:400px;inline-size:300px"><ul></ul></div>';
  host = holder.firstElementChild;
  host.addEventListener('virtualrange', ({ detail }) => draw(detail));
  await until(() => host.querySelector('li') !== null, `${ON}: the first rows`, 4000);
};
const topOf = (name) => {
  const row = document.getElementById(name);
  return row === null ? null : row.getBoundingClientRect().top - host.getBoundingClientRect().top;
};
/** Where it is, once two reads a frame apart agree. */
const at = async (name) => {
  let last = null;
  await until(() => {
    const now = topOf(name);
    const same = now !== null && now === last;
    last = now;
    return same;
  }, `${ON}: ${name} stands still`, 4000);
  return Math.round(last);
};

describe('the page\'s own virtual list', () => {
  it('one added later has the rows near what is seen, and the length of all', async () => {
    await mount();
    expect(await at('r0'), ON).to.equal(0);
    expect(host.querySelectorAll('li').length < 40, `${ON}: ${host.querySelectorAll('li').length} rows`).to.equal(true);
    expect(host.scrollHeight > 30000, `${ON}: CONTROL, ${host.scrollHeight}`).to.equal(true);
    expect(getComputedStyle(host.firstElementChild).listStyleType, ON).to.equal('none');
  });

  it('scrollToIndex brings a row to the top, and splice above it leaves it there', async () => {
    await mount();
    scrollToIndex(host, 500);
    await until(() => topOf('r500') !== null, `${ON}: rendered`, 4000);
    expect(Math.abs(await at('r500')) <= 1, `${ON}: ${topOf('r500')}`).to.equal(true);
    names.unshift(...Array.from({ length: 50 }, (_, i) => `n${i}`));
    splice(host, 0, 0, 50);
    expect(host.getAttribute('data-vera-count'), ON).to.equal('1050');
    expect(Math.abs(await at('r500')) <= 1, `${ON}: after, ${topOf('r500')}`).to.equal(true);
    const { start, end } = rangeOf(host);
    expect(start <= 550 && end > 550, `${ON}: ${start} to ${end}`).to.equal(true);
  });
});
