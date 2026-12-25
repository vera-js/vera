/**
 * **The plain radio group in the three engines**: each look held to the tag's, one added later served by the start of an animation, and the arrows. The rest is the tag's rows
 * (`radio-group.test.js`), over the same `serve.ts`.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/radio-group/dist/development/vera-radio-group.js';
import '../../packages/components/radio-group/dist/development/vera-radio-group-plain.js';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

await new Promise((resolve, reject) => {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../../packages/components/radio-group/dist/vera-radio-group.css', import.meta.url).href, onload: resolve, onerror: reject }));
});

const mount = async (inner) => {
  const wrap = document.createElement('div');
  wrap.innerHTML = inner;
  document.body.append(wrap);
  for (let i = 0; i < 3; i++) {
    flush();
    await Promise.resolve();
  }
  return wrap;
};
afterEach(() => {
  for (const node of [...document.body.children]) if (node.localName === 'div') node.remove();
});
const look = (node, names, more = '') => names.map((name) => `${name}:${getComputedStyle(node, more)[name]}`).join(';');

const INNER = (id) => `<legend>View</legend>${['a', 'b', 'c'].map((name) => `<label><input type="radio" name="${id}" id="${id}-${name}" ${name === 'b' ? 'checked' : ''}> <span data-vera-part="title">${name}</span></label>`).join(' ')}`;
const BOX = ['display', 'flexDirection', 'height', 'width', 'paddingLeft', 'borderTopWidth', 'borderTopColor', 'borderRadius', 'backgroundColor', 'columnGap', 'color', 'opacity', 'cursor'];

describe('the plain radio group', () => {
  it('looks as the tag does, in each appearance, upright and read-only', async () => {
    const seen = new Set();
    for (const [tag, plain] of [['', ''], ['appearance="segmented"', 'data-vera-appearance="segmented"'], ['appearance="button"', 'data-vera-appearance="button"'], ['appearance="card"', 'data-vera-appearance="card"'], ['appearance="rating"', 'data-vera-appearance="rating"'], ['appearance="rating" readonly', 'data-vera-appearance="rating" data-vera-readonly'], ['orientation="vertical"', 'data-vera-orientation="vertical"']]) {
      const [host, own] = (await mount(`<vera-radio-group ${tag}><fieldset>${INNER('t')}</fieldset></vera-radio-group><fieldset data-vera-radio-group ${plain}>${INNER('p')}</fieldset>`)).children;
      const read = (group) => [look(group, BOX), look(group, ['content', 'borderTopWidth'], '::after'), ...[...group.querySelectorAll('label')].flatMap((label) => [look(label, BOX), look(label.firstChild, ['opacity', 'position', 'width', 'accentColor']), look(label, ['content', 'backgroundColor', 'clipPath'], '::before')])];
      expect(read(own), `${ON}: ${tag}`).to.deep.equal(read(host.firstChild));
      seen.add(read(own).join());
      host.parentNode.remove();
    }
    expect(seen.size, `${ON}: CONTROL, they differ`).to.equal(7);
  });

  it("the pill's transition is on while the group is in use, as the tag's, and off when it is not", async () => {
    const [host, own, away] = (await mount(`<vera-radio-group appearance="segmented"><fieldset>${INNER('t')}</fieldset></vera-radio-group><fieldset data-vera-radio-group data-vera-appearance="segmented">${INNER('p')}</fieldset><button>Away</button>`)).children;
    const lasts = () => [host.firstChild, own].map((group) => getComputedStyle(group, '::after').transitionDuration).join();
    for (const [at, expected] of [['t-b', '0.16s,0s'], ['p-b', '0s,0.16s'], ['', '0s,0s']]) {
      (document.getElementById(at) ?? away).focus();
      expect(lasts(), `${ON}: focus in ${at || 'neither'}`).to.equal(expected);
    }
  });

  it('one added later is served; the arrows go around, right to left too', async () => {
    const own = (await mount(`<fieldset dir="rtl" data-vera-radio-group>${INNER('q')}</fieldset>`)).firstChild;
    await until(() => own.getAttribute('role') === 'radiogroup', `${ON}: served`, 4000);
    document.getElementById('q-b').focus();
    for (const [press, id] of [['ArrowLeft', 'q-c'], ['ArrowLeft', 'q-a'], ['ArrowRight', 'q-c'], ['Home', 'q-a']]) {
      await sendKeys({ press });
      expect([document.activeElement.id, own.querySelector(':checked').id], `${ON}: ${press}`).to.deep.equal([id, id]);
    }
  });
});
