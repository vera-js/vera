/**
 * **<vera-local-time> in the three engines: what jsdom cannot answer.** The engine's own Intl, its refusals included, and
 * the text in place before the first paint. Expected text is the engine's own, so two ICU versions never differ here.
 */
import { expect } from '@esm-bundle/chai';
import { wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/local-time/dist/development/vera-local-time.js';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

const MOMENT = '2026-12-02T02:30:00Z';
const read = async (datetime, more = '') => {
  const wrap = document.createElement('div');
  wrap.lang = 'en';
  wrap.innerHTML = `<vera-local-time${more}><time datetime="${datetime}">written</time></vera-local-time>`;
  document.body.append(wrap);
  await new Promise((resolve) => requestAnimationFrame(resolve));
  const text = wrap.querySelector('time').textContent;
  wrap.remove();
  return text;
};
const of = (options) => new Intl.DateTimeFormat('en', options).format(new Date(MOMENT));

describe('vera-local-time', () => {
  it("is in the engine's zone by the first frame, and in the one asked for", async () => {
    expect(await read(MOMENT, ' date-style="full" time-style="long"'), ON).to.equal(of({ dateStyle: 'full', timeStyle: 'long' }));
    const tokyo = of({ dateStyle: 'full', timeStyle: 'long', timeZone: 'Asia/Tokyo' });
    expect(tokyo, `${ON}: CONTROL`).to.not.equal(of({ dateStyle: 'full', timeStyle: 'long', timeZone: 'America/New_York' }));
    expect(await read(MOMENT, ' date-style="full" time-style="long" time-zone="Asia/Tokyo"'), ON).to.equal(tokyo);
  });

  it('a date alone is that date', async () => {
    expect(await read('2026-12-02', ' date-style="long" time-zone="America/Los_Angeles"'), ON).to.equal('December 2, 2026');
  });

  it('an option the engine refuses costs that option alone, and development names it', async () => {
    const said = [];
    const { warn } = console;
    console.warn = (line) => String(line).trim().endsWith('(local-time-tag-goes)') || said.push(String(line));
    try {
      const wrap = document.createElement('div');
      wrap.lang = 'en';
      wrap.innerHTML = `<vera-local-time date-style="long" weekday="short" time-zone="UTC"><time datetime="${MOMENT}">written</time></vera-local-time>`;
      document.body.append(wrap);
      await until(() => said.length > 0 && wrap.querySelector('time').textContent !== 'written', `${ON}: it was written anew`, 2000);
      expect(wrap.querySelector('time').textContent, ON).to.equal('December 2, 2026');
      wrap.remove();
    } finally {
      console.warn = warn;
    }
    expect(said.length, ON).to.equal(1);
    expect(said[0], ON).to.include('weekday="short"');
  });
});
