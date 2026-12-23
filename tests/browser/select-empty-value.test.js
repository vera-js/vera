/**
 * An option whose value is '' in a form: what `<vera-select>` sends, what it asks for and where a reset goes, beside a
 * native select with the same options in the same form.
 */
import { expect } from '@esm-bundle/chai';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/select';
import { until } from './until.js';

wire([renderer, styles]);

const NONE = '<option value="">None</option>';
const A = '<option value="a">Alpha</option>';
const formWith = async (options, attributes = 'required') => {
  const form = document.createElement('form');
  form.innerHTML = `<select name="native" ${attributes}>${options}</select><vera-select name="vera" ${attributes}>${options}</vera-select>`;
  document.body.append(form);
  const [native, vera] = form.children;
  await until(() => vera.shadowRoot?.querySelector('[part="trigger"]'), 'the select is drawn', 4000);
  return { form, native, vera };
};
const states = ({ form, native, vera }) => {
  const data = new FormData(form);
  return ['native', 'vera'].map((name, i) => {
    const element = [native, vera][i];
    return { sent: data.getAll(name), missing: element.validity.valueMissing, valid: element.checkValidity(), chosen: [...element.selectedOptions].map((option) => option.label) };
  });
};

for (const [where, options] of [['first', NONE + A], ['after another', A + NONE]])
  it(`an empty option ${where}: sent, asked for and shown as a native select does (CONTROL: another answer is sent and valid)`, async () => {
    const made = await formWith(options);
    for (const value of ['a', '']) {
      made.native.value = made.vera.value = value;
      const [native, vera] = states(made);
      expect(vera, `value = '${value}'`).to.deep.equal(native);
      expect(native.sent, 'CONTROL: the native one has it').to.deep.equal([value]);
    }
    expect(states(made)[0].missing, 'CONTROL: only a first one is a placeholder').to.equal(where === 'first');
    made.form.remove();
  });

it('a reset goes back to an empty option the markup chose, in both', async () => {
  const made = await formWith(A + '<option value="" selected>None</option>');
  made.native.value = made.vera.value = 'a';
  expect(states(made)[1], 'CONTROL').to.deep.equal(states(made)[0]);
  made.form.reset();
  const [native, vera] = states(made);
  expect(vera).to.deep.equal(native);
  expect(native.chosen, 'CONTROL').to.deep.equal(['None']);
  made.form.remove();
});
