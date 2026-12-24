/**
 * A form's own reset, on `<vera-select>` and on a native select beside it whose option is `defaultSelected`: what the form
 * sends after it. How the value was given: by a template's property, by the element's, and by the attribute.
 */
import { expect } from '@esm-bundle/chai';
import { define, html, wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/select';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer, styles]);

const OPTIONS = [{ label: 'Alpha', value: 'a' }, { label: 'Beta', value: 'b' }];
define({ tag: 'select-reset-page' }, () => () => html`<vera-select .options=${OPTIONS} .value=${'a'}></vera-select>`);
const GIVEN = {
  'a property in a template': (box) => box.append(document.createElement('select-reset-page')),
  'a property before it is appended': (box) => box.append(Object.assign(document.createElement('vera-select'), { options: OPTIONS, value: 'a' })),
  'an attribute, the options after it': (box) => {
    box.innerHTML = '<vera-select value="a"></vera-select>';
    box.firstElementChild.options = OPTIONS;
  },
};

for (const [how, give] of Object.entries(GIVEN))
  it(`${how}: a reset sends what the native select sends (CONTROL: another choice is sent before it)`, async () => {
    const form = document.createElement('form');
    form.innerHTML = '<select name="native"><option value="a">Alpha</option><option value="b">Beta</option></select><div></div>';
    document.body.append(form);
    const [native, box] = form.children;
    native.options[0].defaultSelected = true;
    give(box);
    await until(() => box.querySelector('vera-select'), `${ON}: in the page`, 4000);
    const vera = box.querySelector('vera-select');
    vera.setAttribute('name', 'vera');
    const sent = () => [new FormData(form).getAll('native'), new FormData(form).getAll('vera')];
    await until(() => vera.shadowRoot?.querySelector('[part="trigger"]'), `${ON}: drawn`, 4000);
    expect(sent(), `${ON}: at first`).to.deep.equal([['a'], ['a']]);
    native.value = vera.value = 'b';
    expect(sent(), `${ON}: CONTROL`).to.deep.equal([['b'], ['b']]);
    form.reset();
    expect(sent(), `${ON}: after the reset`).to.deep.equal([['a'], ['a']]);
    await until(() => vera.shadowRoot.querySelector('[part="trigger"]').textContent.includes('Alpha'), `${ON}: its name is shown`, 2000);
    form.remove();
  });
