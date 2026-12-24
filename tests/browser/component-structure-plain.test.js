/**
 * **Components whose own rules are all look, with no look (`./structure`), against the whole ones**, as `component-structure.test.js` reads the
 * others: a file input, a field edited in place, a list of contents and a progress bar. Their structure adopts no rule.
 *
 * - Every state of the demos (`structure-rows.js`): with no sheet, and with `<name>.css` linked.
 * - The same presses, keys and drops give the same events, values, states and focus.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import { wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import { defineAs as fileInputAs } from '../../packages/components/file-input/dist/development/vera-file-input-element.js';
import { defineAs as inlineEditAs } from '../../packages/components/inline-edit/dist/development/vera-inline-edit-element.js';
import { defineAs as tocAs } from '../../packages/components/toc/dist/development/vera-toc-element.js';
import { defineAs as progressAs } from '../../packages/components/progress/dist/development/vera-progress-element.js';
import '../../packages/components/file-input/dist/development/vera-file-input-structure.js';
import '../../packages/components/inline-edit/dist/development/vera-inline-edit-structure.js';
import '../../packages/components/toc/dist/development/vera-toc-structure.js';
import '../../packages/components/progress/dist/development/vera-progress-structure.js';
import { ON } from './engine.js';
import { clear, compareDemos, frame, placer, told } from './structure-rows.js';
import { until } from './until.js';

wire([renderer]);
const NAMES = ['file-input', 'inline-edit', 'toc', 'progress'];
fileInputAs('whole-file-input');
inlineEditAs('whole-inline-edit');
tocAs('whole-toc');
progressAs('whole-progress');
const place = placer(NAMES);
afterEach(clear);
compareDemos(NAMES, place);

const part = (box, name) => box.querySelector(`[data-vera-part="${name}"]`);

it('a file dropped and taken out, a field saved, a link current and a bar done: the same events, values, states and focus', async () => {
  const run = async (whole) => {
    const heard = [];
    const out = [];
    const hear = (box, ...types) => types.forEach((type) => box.addEventListener(type, ({ detail }) => heard.push(`${type} ${detail?.value ?? ''}`), true));
    const files = await place('<vera-file-input><label>Files <input type="file" multiple></label></vera-file-input>', { whole });
    hear(files, 'input', 'change', 'fileinputchange');
    const dataTransfer = new DataTransfer();
    for (const name of ['a.txt', 'b.txt']) dataTransfer.items.add(new File(['x'], name, { type: 'text/plain' }));
    files.firstElementChild.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }));
    await until(() => files.querySelectorAll('li').length === 2, `${ON}: two files`, 3000);
    out.push(told(files));
    part(files, 'remove').focus();
    await sendKeys({ press: 'Enter' });
    await until(() => files.querySelectorAll('li').length === 1, `${ON}: one file`, 3000);
    out.push([...told(files), files.querySelector('input').files[0].name]);
    const field = await place('<vera-inline-edit><input aria-label="Title" value="One"></vera-inline-edit>', { whole });
    hear(field, 'inlineeditsave');
    field.querySelector('input').focus();
    await sendKeys({ press: 'End' });
    await sendKeys({ type: ' two' });
    await sendKeys({ press: 'Enter' });
    await until(() => heard.includes('inlineeditsave One two'), () => `${ON}: saved, heard ${heard}`, 3000);
    out.push(told(field));
    const contents = await place('<vera-toc><nav aria-label="Contents"><ol><li><a href="#s-one">One</a></li><li><a href="#s-two">Two</a></li></ol></nav></vera-toc><h3 id="s-one">One</h3><h3 id="s-two">Two</h3>', { whole });
    const current = () => [...contents.querySelectorAll('a')].map((link) => link.getAttribute('aria-current'));
    await until(() => current().filter((each) => each === 'true').length === 1, () => `${ON}: one link is current, ${current()}`, 3000);
    out.push(current());
    const bar = await place('<vera-progress><label>Upload <progress max="100" value="40"></progress></label> <span data-vera-part="value"></span></vera-progress>', { whole });
    await until(() => part(bar, 'value').textContent !== '', `${ON}: its value in words`, 3000);
    out.push([...told(bar), part(bar, 'value').textContent]);
    bar.querySelector('progress').value = 100;
    await until(() => part(bar, 'value').textContent.includes('100'), `${ON}: done`, 3000);
    await frame();
    out.push([...told(bar), part(bar, 'value').textContent]);
    return [out, heard];
  };
  const [whole, structure] = [await run(true), await run(false)];
  expect(structure, ON).to.deep.equal(whole);
  expect(structure[0][1].at(-1), `${ON}: CONTROL, the file that is left`).to.equal('b.txt');
});
