/**
 * **A press on the words of a `<label>` focuses the control it names**, by a real mouse: a native select, and those of ours that a label can name (a
 * form-associated element). The engine clicks the host for it and focuses nothing (docs/BROWSER-LEDGER.md), so each does it itself. A script's click on the control
 * focuses a native one neither. Where the label is around the control, Firefox clicks the host after every press in it as well, which must leave the focus alone.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '@verajs/core';
import { renderer } from '@verajs/renderer';
import { slots } from '@verajs/renderer/slots';
import { styles } from '@verajs/styles';
import '@vera-components/select';
import '@vera-components/calendar';
import '@vera-components/listbox';
import '@vera-components/tree/form';
import { ON } from './engine.js';
import { frames, until } from './until.js';

wire([renderer, slots, styles]);

const OPTIONS = '<option value="a">Alpha</option><option value="b">Beta</option>';
const CONTROLS = {
  'a native select': { markup: `<select id="it">${OPTIONS}</select>`, stop: 'select' },
  'a select': { markup: `<vera-select id="it">${OPTIONS}</vera-select>`, stop: '[part="trigger"]' },
  'a light select': { markup: `<vera-select id="it" light>${OPTIONS}</vera-select>`, stop: '[part="trigger"]' },
  'a select with a button of the page': { markup: `<vera-select id="it"><button type="button" slot="trigger">Own</button>${OPTIONS}</vera-select>`, stop: '[slot="trigger"]' },
  'a calendar': { markup: '<vera-calendar id="it" name="day" value="2026-12-16"></vera-calendar>', stop: 'td[data-date="2026-12-16"]' },
  'a listbox': { markup: '<vera-listbox id="it" name="to"><ul><li>Ann</li><li>Ben</li></ul></vera-listbox>', stop: '[role="option"]' },
  'a tree of a form': { markup: '<vera-tree id="it" name="where" selection="single"><ul><li><span>One</span></li><li><span>Two</span></li></ul></vera-tree>', stop: '[role="treeitem"]' },
};
const LABELS = {
  around: (control) => `<label style="display:block"><span id="words">Sort by this</span> ${control}</label>`,
  for: (control) => `<label for="it"><span id="words">Sort by this</span></label> ${control}`,
};
let form;
afterEach(() => form.remove());
const mount = async (markup) => {
  form = document.body.appendChild(document.createElement('form'));
  form.innerHTML = `<div tabindex="-1">${markup}<p><input id="before" aria-label="Before"></p></div>`;
  await frames(3);
  const it = form.querySelector('#it');
  form.querySelector('#before').focus();
  return it;
};
const focused = () => {
  let at = document.activeElement;
  while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement;
  return at;
};
const press = async (node) => {
  node.scrollIntoView({ block: 'center' });
  const { left, top, width, height } = node.getBoundingClientRect();
  await sendMouse({ type: 'click', position: [Math.round(left + width / 2), Math.round(top + height / 2)] });
  await frames(3);
};

for (const [name, { markup, stop }] of Object.entries(CONTROLS))
  for (const [how, label] of Object.entries(LABELS))
    it(`${name}, the label ${how === 'for' ? 'beside it' : 'around it'}: a press on the words focuses it, opens and changes nothing`, async () => {
      const it = await mount(label(markup));
      let changes = 0;
      it.addEventListener('change', () => changes++);
      expect(it.contains(focused()), `${ON}: CONTROL, the focus is elsewhere`).to.equal(false);
      await press(form.querySelector('#words'));
      expect(focused()?.matches(stop), `${ON}: ${focused()?.outerHTML.slice(0, 90)}`).to.equal(true);
      expect(changes, ON).to.equal(0);
      if (it.localName === 'vera-select') expect(it.matches(':state(open)'), `${ON}: closed`).to.equal(false);
    });

it('a script\'s click focuses none of these, as it does not a native select, and neither does a press on the label of a disabled one', async () => {
  for (const name of ['a native select', 'a select', 'a calendar', 'a tree of a form']) {
    const it = await mount(LABELS.for(CONTROLS[name].markup));
    it.click();
    expect(focused()?.id, `${ON}: ${name}`).to.equal('before');
    form.remove();
  }
  const it = await mount(LABELS.for(`<vera-select id="it" disabled>${OPTIONS}</vera-select>`));
  await press(form.querySelector('#words'));
  expect(it.matches(':focus-within'), `${ON}: disabled`).to.equal(false);
});

it('the label around a searchable select: a press on its trigger opens it, and the search line keeps the focus and hears the keys', async () => {
  const it = await mount(LABELS.around(`<vera-select id="it" searchable>${OPTIONS}</vera-select>`));
  const part = (name) => it.shadowRoot.querySelector(`[part="${name}"]`);
  await press(part('trigger'));
  await until(() => it.matches(':state(open)') && focused() === part('search'), `${ON}: open, and the search line has it`, 2000);
  await frames(5);
  expect(focused() === part('search'), `${ON}: it stays`).to.equal(true);
  await sendKeys({ press: 'b' });
  await until(() => it.shadowRoot.querySelectorAll('[part="option"]').length === 1, `${ON}: one match`, 2000);
  it.close();
});
