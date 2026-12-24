/**
 * **What describes a `<vera-select>`, and that it is invalid, is said where the focus is**: its trigger, inside a shadow
 * root that an id in the page does not reach. The hint and the error are elements of the page, read through the trigger's
 * own references.
 */
import { expect } from '@esm-bundle/chai';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { styles } from '@verajs/styles';
import '@vera-components/select';
import { ON } from './engine.js';
import { frames, until } from './until.js';

wire([renderer, styles]);
let box;
afterEach(() => box.remove());

/** What the trigger is described by, as text. */
const said = (trigger) => (trigger.ariaDescribedByElements ?? []).map((element) => element.textContent).join(' ');
const mount = async (attributes) => {
  box = document.body.appendChild(document.createElement('div'));
  box.innerHTML = `<vera-select aria-label="City" ${attributes}><option value="o">Oslo</option></vera-select><p id="hint">Where you live</p><p id="error">Choose a city</p>`;
  const select = box.querySelector('vera-select');
  const trigger = await until(() => (select.shadowRoot ?? select).querySelector('[part="trigger"]'), `${ON}: drawn`, 3000);
  await frames(2);
  return { select, trigger };
};

describe('<vera-select>: its description and its error', () => {
  it('CONTROL: the engine has element references, and one set across the shadow boundary is kept', async () => {
    const { trigger } = await mount('');
    expect([trigger.hasAttribute('aria-describedby'), trigger.hasAttribute('aria-invalid')], `${ON}: with neither`).to.deep.equal([false, false]);
    trigger.ariaDescribedByElements = [box.querySelector('#hint')];
    expect(said(trigger), ON).to.equal('Where you live');
  });

  for (const mode of ['', 'light'])
    it(`the trigger is described and invalid as the element is, followed as it changes${mode && ', in light mode'}`, async () => {
      const { select, trigger } = await mount(`${mode} aria-describedby="hint error" aria-invalid="true"`);
      expect([said(trigger), trigger.getAttribute('aria-invalid')], ON).to.deep.equal(['Where you live Choose a city', 'true']);

      box.querySelector('#error').textContent = 'Pick one of these';
      expect(said(trigger), `${ON}: the text is read as it is`).to.equal('Where you live Pick one of these');

      select.setAttribute('aria-describedby', 'hint');
      select.setAttribute('aria-invalid', 'false');
      await until(() => said(trigger) === 'Where you live', `${ON}: the error went`, 2000);
      expect(trigger.getAttribute('aria-invalid'), ON).to.equal('false');

      select.removeAttribute('aria-describedby');
      select.removeAttribute('aria-invalid');
      await until(() => said(trigger) === '', `${ON}: described by nothing`, 2000);
      expect([trigger.hasAttribute('aria-describedby'), trigger.hasAttribute('aria-invalid')], ON).to.deep.equal([false, false]);
    });

  it('an error that comes and goes, a new element each time as a form draws it: the trigger has it while it stands', async () => {
    const { select, trigger } = await mount('');
    box.querySelector('#error').remove();
    for (const text of ['Choose a city', 'That city is full', 'Choose another']) {
      expect(trigger.ariaDescribedByElements ?? [], `${ON}: before "${text}"`).to.deep.equal([]);
      const error = document.createElement('p');
      Object.assign(error, { id: 'error', textContent: text });
      box.append(error);
      select.setAttribute('aria-describedby', 'error');
      select.setAttribute('aria-invalid', 'true');
      await until(() => trigger.getAttribute('aria-invalid') === 'true', `${ON}: "${text}" came`, 2000);
      const by = trigger.ariaDescribedByElements ?? [];
      expect([by.length, by[0] === error, said(trigger)], ON).to.deep.equal([1, true, text]);
      error.remove();
      select.removeAttribute('aria-describedby');
      select.removeAttribute('aria-invalid');
      await until(() => !trigger.hasAttribute('aria-invalid'), `${ON}: "${text}" went`, 2000);
    }
    expect(trigger.ariaDescribedByElements ?? [], `${ON}: at the end`).to.deep.equal([]);
  });

  it('elements a script gives the select are the trigger\'s too', async () => {
    const { select, trigger } = await mount('');
    select.ariaDescribedByElements = [box.querySelector('#hint')];
    await until(() => said(trigger) === 'Where you live', `${ON}: described`, 2000);
  });
});
