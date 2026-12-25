/**
 * **The plain checkbox (`@vera-components/checkbox/plain`) in the three engines**: mixed as an attribute on the page's own input. The first group runs over both
 * forms, `<vera-checkbox>` and `<input data-vera-checkbox>`; the second is the plain form's own, how it hears of its attribute. Correctness only.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/checkbox/dist/development/vera-checkbox.js';
import { adopt } from '../../packages/components/checkbox/dist/development/vera-checkbox-plain.js';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

const LINK = `<link rel="stylesheet" href="${new URL('../../packages/components/checkbox/dist/vera-checkbox.css', import.meta.url).href}">`;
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
const mixed = (input, is = true) => until(() => input.matches(':indeterminate') === is, `${ON}: ${is ? '' : 'not '}mixed`, 4000);
const LABELED = (marks = '') => `<label><input type="checkbox" name="all" ${marks}> Select all</label>`;

const FORMS = [
  { form: 'the tag', html: (is) => `<vera-checkbox ${is ? 'indeterminate' : ''}>${LABELED()}</vera-checkbox>`, at: (input) => input.closest('vera-checkbox'), name: 'indeterminate' },
  { form: 'the plain form', html: (is) => LABELED(`data-vera-checkbox ${is ? 'data-vera-indeterminate' : ''}`), at: (input) => input, name: 'data-vera-indeterminate' },
];

afterEach(() => {
  for (const node of [...document.body.children]) if (node.localName === 'div') node.remove();
});

for (const { form, html, at, name } of FORMS)
  describe(`a mixed checkbox: ${form}`, () => {
    it('the attribute makes it mixed, and its going makes it not', async () => {
      const input = (await mount(html(false))).querySelector('input');
      expect(input.indeterminate, `${ON}: CONTROL`).to.equal(false);
      at(input).setAttribute(name, '');
      await mixed(input);
      at(input).removeAttribute(name);
      await mixed(input, false);
    });

    it('a click and Space clear mixed, flip checked and take the attribute off', async () => {
      for (const press of ['click', 'Space']) {
        const input = (await mount(html(true))).querySelector('input');
        await mixed(input);
        input.focus();
        if (press === 'click') input.click();
        else await sendKeys({ press });
        expect([input.checked, input.indeterminate, at(input).hasAttribute(name)], `${ON}: ${press}`).to.deep.equal([true, false, false]);
      }
    });

    it('a click a listener cancels keeps mixed, checked and the attribute', async () => {
      const input = (await mount(html(true))).querySelector('input');
      await mixed(input);
      input.addEventListener('click', (event) => event.preventDefault());
      input.click();
      expect([input.checked, input.indeterminate, at(input).hasAttribute(name)], ON).to.deep.equal([false, true, true]);
    });
  });

describe('the plain checkbox', () => {
  it('looks as the one in the tag does, at rest, checked and mixed', async () => {
    const wrap = await mount(FORMS.map(({ html }) => html(true)).join(''));
    const [inTag, plain] = wrap.querySelectorAll('input');
    const look = (input) => {
      const { appearance, inlineSize, borderRadius, backgroundColor, backgroundImage, boxShadow } = getComputedStyle(input);
      return [appearance, inlineSize, borderRadius, backgroundColor, backgroundImage, boxShadow];
    };
    await mixed(plain);
    expect(look(plain), `${ON}: mixed`).to.deep.equal(look(inTag));
    for (const input of [inTag, plain]) input.click();
    expect(look(plain), `${ON}: checked`).to.deep.equal(look(inTag));
    for (const input of [inTag, plain]) input.click();
    expect(look(plain), `${ON}: at rest`).to.deep.equal(look(inTag));
    expect(look(plain)[0], `${ON}: CONTROL, it is ours`).to.equal('none');
  });

  it('one added mixed, put back, swapped in or shown is mixed; "false" is not', async () => {
    const wrap = await mount(`${LABELED('data-vera-checkbox data-vera-indeterminate')}<section hidden>${LABELED('data-vera-checkbox data-vera-indeterminate')}</section>${LABELED('data-vera-checkbox data-vera-indeterminate="false"')}`);
    const [first, hidden, no] = wrap.querySelectorAll('input');
    await mixed(first);
    expect(no.indeterminate, ON).to.equal(false);
    wrap.querySelector('section').hidden = false;
    await mixed(hidden);
    const swapped = first.cloneNode();
    swapped.indeterminate = false;
    first.replaceWith(swapped);
    await mixed(swapped);
    no.setAttribute('data-vera-indeterminate', 'true');
    await mixed(no);
  });

  it('data-vera-shape="circle" rounds it (CONTROL: without it it is not round)', async () => {
    const wrap = await mount(LABELED('data-vera-checkbox data-vera-shape="circle"') + LABELED('data-vera-checkbox'));
    const [round, square] = [...wrap.querySelectorAll('input')].map((input) => getComputedStyle(input).borderTopLeftRadius);
    expect([round, square === round], ON).to.deep.equal(['50%', false]);
  });

  it('with data-vera-look="none" it is the engine\'s own, and mixed', async () => {
    const input = (await mount(LABELED('data-vera-checkbox data-vera-look="none" data-vera-indeterminate'))).querySelector('input');
    await mixed(input);
    expect(getComputedStyle(input).appearance, ON).to.not.equal('none');
  });

  it('in a shadow root with adopt(root) it is mixed, and a click takes the attribute off (CONTROL: with no adopt, not)', async () => {
    const wrap = await mount('<section></section><section></section>');
    const [bare, adopted] = [...wrap.children].map((host) => host.attachShadow({ mode: 'open' }));
    for (const root of [bare, adopted]) root.innerHTML = LINK;
    adopt(adopted);
    adopt(adopted);
    /** Added after, so it is heard and not found. */
    for (const root of [bare, adopted]) root.append((await mount(LABELED('data-vera-checkbox data-vera-indeterminate'))).firstElementChild);
    const input = adopted.querySelector('input');
    await mixed(input);
    expect(bare.querySelector('input').indeterminate, `${ON}: CONTROL`).to.equal(false);
    input.click();
    expect([input.checked, input.hasAttribute('data-vera-indeterminate')], ON).to.deep.equal([true, false]);
  });

  it('development names an input with no name and a mark on something else, once each (CONTROL: a good one gets nothing)', async () => {
    const lines = [];
    const { warn } = console;
    console.warn = (...line) => lines.push(line.join(' '));
    try {
      const wrap = await mount(LABELED('data-vera-checkbox') + FORMS[0].html(false));
      wrap.insertAdjacentHTML('beforeend', '<input type="checkbox" data-vera-checkbox><span data-vera-checkbox></span>');
      await until(() => lines.length >= 2, () => `${ON}: two lines, of ${lines.join(' | ')}`, 4000);
      wrap.firstElementChild.append(' or none');
      await new Promise((resolve) => setTimeout(resolve, 0));
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(lines.map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1]), ON).to.deep.equal(['checkbox-no-name', 'checkbox-wrong-element']);
    } finally {
      console.warn = warn;
    }
  });
});
