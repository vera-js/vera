/**
 * **<vera-format-number> in the three engines: what jsdom cannot answer.** The engine's own Intl, whether it reads a long
 * string exactly, and the text in place before the first paint and after a property write.
 */
import { expect } from '@esm-bundle/chai';
import { wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/format-number/dist/development/vera-format-number.js';
import { ON } from './engine.js';

wire([renderer]);

const mount = async (value, more = '') => {
  const wrap = document.createElement('div');
  wrap.lang = 'en';
  wrap.innerHTML = `<vera-format-number${more}><data value="${value}">written</data></vera-format-number>`;
  document.body.append(wrap);
  await new Promise((resolve) => requestAnimationFrame(resolve));
  return wrap;
};

describe('vera-format-number', () => {
  it('is written by the first frame, and follows a property write by the microtask after it', async () => {
    const wrap = await mount('1234.5', ' currency="EUR"');
    const data = wrap.querySelector('data');
    expect(data.textContent, ON).to.equal('€1,234.50');
    data.value = '2';
    await Promise.resolve();
    expect(data.textContent, ON).to.equal('€2.00');
    wrap.remove();
  });

  it('digits a JavaScript number would lose are kept', async () => {
    expect(new Intl.NumberFormat('en').format(Number('12345678901234567890')), `${ON}: CONTROL`).to.not.equal('12,345,678,901,234,567,890');
    const wrap = await mount('12345678901234567890');
    expect(wrap.textContent, ON).to.equal('12,345,678,901,234,567,890');
    wrap.remove();
  });

  it('a unit and a compact number are the engine\'s own', async () => {
    const wrap = await mount('1500', ' unit="megabyte" notation="compact"');
    expect(wrap.textContent, ON).to.equal(new Intl.NumberFormat('en', { style: 'unit', unit: 'megabyte', notation: 'compact' }).format(1500));
    expect(wrap.textContent, `${ON}: CONTROL`).to.not.equal('written');
    wrap.remove();
  });
});
