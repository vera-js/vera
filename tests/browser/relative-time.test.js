/**
 * **<vera-relative-time> in the three engines: what jsdom cannot answer.** The engine's own Intl and timers, the words in
 * place before the first paint, and one timer for a page of them. Correctness only, headless.
 */
import { expect } from '@esm-bundle/chai';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/relative-time/dist/development/vera-relative-time.js';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

const mount = (inner) => {
  const wrap = document.createElement('div');
  wrap.lang = 'en';
  wrap.innerHTML = inner;
  document.body.append(wrap);
  return wrap;
};
const ago = (ms) => new Date(Date.now() - ms).toISOString();
const host = (ms, more = '') => `<vera-relative-time${more}><time datetime="${ago(ms)}">written</time></vera-relative-time>`;

describe('vera-relative-time', () => {
  it('the words are there by the first frame, and the author\'s text was there until the element was', async () => {
    const wrap = mount(host(3 * 3_600_000) + '<x-undefined><time>written</time></x-undefined>');
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const [served, control] = wrap.querySelectorAll('time');
    expect(control.textContent, `${ON}: CONTROL`).to.equal('written');
    expect(served.textContent, ON).to.equal('3 hours ago');
    wrap.remove();
  });

  it("the words change by the engine's own timer, when due", async () => {
    const wrap = mount(host(5 * 60_000 + 28_500));
    flush();
    const time = wrap.querySelector('time');
    expect(time.textContent, `${ON}: CONTROL: before`).to.equal('5 minutes ago');
    if (document.hidden) throw new Error(`${ON}: the page is hidden, so this row has no timer to read`);
    await until(() => time.textContent === '6 minutes ago', 'the next minute', 5000);
    wrap.remove();
  });

  it('a hundred of them hold one timer between them, and none when they are gone', async () => {
    const { setTimeout: set, clearTimeout: clear } = window;
    const live = new Set();
    /** Only a wait of a second or more is the clock's; the development warnings wait 0. */
    window.setTimeout = (fn, ms, ...rest) => {
      const id = set.call(window, fn, ms, ...rest);
      if (ms >= 1000) live.add(id);
      return id;
    };
    window.clearTimeout = (id) => (live.delete(id), clear.call(window, id));
    try {
      const wrap = mount(Array.from({ length: 100 }, (_, n) => host(n * 3_600_000)).join(''));
      flush();
      expect(live.size, ON).to.equal(1);
      wrap.remove();
      flush();
      await Promise.resolve();
      flush();
      expect(live.size, `${ON}: gone`).to.equal(0);
    } finally {
      window.setTimeout = set;
      window.clearTimeout = clear;
    }
  });
});
