/**
 * **Components whose own rules are all look or nearly so, with no look (`./structure`), against the whole ones**, as `component-structure.test.js`
 * reads the others: a file input, a field edited in place, a list of contents and a progress bar, whose structure adopts no rule; a tour, a picture to cut, and a toolbar.
 *
 * - Every state of the demos (`structure-rows.js`): with no sheet, and with `<name>.css` linked.
 * - The same presses, keys and drops give the same events, values, states and focus.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import { defineAs as fileInputAs } from '../../packages/components/file-input/dist/development/vera-file-input-element.js';
import { defineAs as inlineEditAs } from '../../packages/components/inline-edit/dist/development/vera-inline-edit-element.js';
import { defineAs as tocAs } from '../../packages/components/toc/dist/development/vera-toc-element.js';
import { defineAs as progressAs } from '../../packages/components/progress/dist/development/vera-progress-element.js';
import { defineAs as tourAs } from '../../packages/components/tour/dist/development/vera-tour-element.js';
import { defineAs as imageCropperAs } from '../../packages/components/image-cropper/dist/development/vera-image-cropper-element.js';
import { defineAs as toolbarAs } from '../../packages/components/toolbar/dist/development/vera-toolbar-element.js';
import '../../packages/components/file-input/dist/development/vera-file-input-structure.js';
import '../../packages/components/inline-edit/dist/development/vera-inline-edit-structure.js';
import '../../packages/components/toc/dist/development/vera-toc-structure.js';
import '../../packages/components/progress/dist/development/vera-progress-structure.js';
import '../../packages/components/tour/dist/development/vera-tour-structure.js';
import '../../packages/components/image-cropper/dist/development/vera-image-cropper-structure.js';
import '../../packages/components/toolbar/dist/development/vera-toolbar-structure.js';
import { ON } from './engine.js';
import { clear, compareDemos, frame, made, placer, told } from './structure-rows.js';
import { until } from './until.js';

wire([renderer]);
const NAMES = ['file-input', 'inline-edit', 'toc', 'progress', 'tour', 'image-cropper', 'toolbar'];
fileInputAs('whole-file-input');
inlineEditAs('whole-inline-edit');
tocAs('whole-toc');
progressAs('whole-progress');
tourAs('whole-tour');
imageCropperAs('whole-image-cropper');
toolbarAs('whole-toolbar');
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
    /** Not by the End key, which moves no caret in a field on a Mac. */
    field.querySelector('input').setSelectionRange(3, 3);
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

it('a tour walked to its end, and a crop typed and pulled: the same steps, numbers, places and events; the outline of a target is the look alone', async () => {
  const canvas = Object.assign(document.createElement('canvas'), { width: 400, height: 200 });
  canvas.getContext('2d').fillRect(0, 0, 400, 200);
  const SIDES = ['left', 'top', 'width', 'height'];
  const outlines = [];
  const run = async (whole) => {
    const heard = [];
    const out = [];
    const tour = await place('<button id="t-one">One</button><input id="t-two" aria-label="Two"><vera-tour><ol><li><h3>First</h3><a href="#t-one" data-vera-part="target">Go</a></li><li><h3>Second</h3><a href="#t-two" data-vera-part="target">Go</a></li></ol><button type="button" data-vera-part="start" hidden>Start</button></vera-tour>', { whole });
    await until(() => !part(tour, 'start').hidden, `${ON}: the tour can start`, 3000);
    for (const type of ['beforetourstep', 'tourstep', 'tourend']) tour.addEventListener(type, ({ detail }) => heard.push(`${type} ${detail.index ?? detail.reason ?? ''}`));
    part(tour, 'start').click();
    for (const next of ['next', 'done']) {
      const target = tour.querySelector('[data-vera-tour-target]');
      out.push([...told(tour), part(tour, 'count').textContent, target.id, getComputedStyle(part(tour, 'panel').querySelector('[data-vera-part="target"]') ?? target).display]);
      outlines.push(getComputedStyle(target).outlineStyle);
      part(tour, next).click();
    }
    out.push([part(tour, 'panel') === null, tour.querySelectorAll('[data-vera-tour-target]').length]);
    const crop = await place(`<vera-image-cropper><div data-vera-part="picture"><img src="${canvas.toDataURL()}" alt="" draggable="false"></div>${SIDES.map((side, i) => `<input type="number" step="any" aria-label="${side}" data-vera-part="${side}" value="${[10, 10, 50, 50][i]}">`).join('')}</vera-image-cropper>`, { whole });
    await until(() => part(crop, 'frame') !== null && crop.querySelector('img').naturalWidth === 400, `${ON}: the picture`, 4000);
    for (const type of ['input', 'change']) crop.addEventListener(type, ({ target }) => heard.push(`${type} ${target.dataset.veraPart}`));
    const where = () => {
      const [from, at] = [part(crop, 'picture'), part(crop, 'frame')].map((node) => node.getBoundingClientRect());
      return [at.left - from.left, at.top - from.top, at.width, at.height].map(Math.round);
    };
    out.push(where());
    part(crop, 'width').value = 30;
    for (const type of ['input', 'change']) part(crop, 'width').dispatchEvent(new Event(type, { bubbles: true }));
    await frame();
    out.push(where());
    crop.scrollIntoView();
    const { left, top, width, height } = part(crop, 'frame').getBoundingClientRect();
    const middle = [Math.round(left + width / 2), Math.round(top + height / 2)];
    await sendMouse({ type: 'move', position: middle });
    await sendMouse({ type: 'down' });
    await sendMouse({ type: 'move', position: [middle[0] + 40, middle[1] + 20] });
    await sendMouse({ type: 'up' });
    await frame();
    out.push([where(), SIDES.map((side) => Math.round(Number(part(crop, side).value)))]);
    return [out, heard];
  };
  const [whole, structure] = [await run(true), await run(false)];
  expect(structure, ON).to.deep.equal(whole);
  expect([structure[0][3], structure[0][4], structure[0][5]], `${ON}: CONTROL, 400 by 200, pulled by a tenth each way`).to.deep.equal([[40, 20, 200, 100], [40, 20, 120, 100], [[80, 40, 120, 100], [20, 20, 30, 50]]]);
  expect(outlines[0], `${ON}: CONTROL, the whole one outlines its target`).to.equal('solid');
  expect(outlines[2], `${ON}: the structure leaves it`).not.to.equal('solid');
});

it('a toolbar folded behind its More button, walked, pressed, opened and closed: the same controls shown, events, states and focus; with toolbar.css linked it is the row of the look', async () => {
  const BOX = 'box-sizing:border-box;inline-size:60px;margin:0;padding:0;border:0;overflow:hidden';
  const markup = `<div style="inline-size:210px"><vera-toolbar aria-label="Format" toggles>${['a', 'b', 'c', 'd'].map((name) => `<button type="button" aria-pressed="false" style="${BOX}">${name}</button>`).join('')}<button type="button" data-vera-part="more" hidden style="${BOX}">More</button></vera-toolbar></div>`;
  /** Two and the button take 180 px of the 210 with no gap, and 188 with the look's: both fold to the same. */
  const seen = (box) => [...box.querySelectorAll('button')].filter((node) => node.getClientRects().length > 0).map((node) => node.textContent).join(' ');
  const folds = (box, want) => until(() => seen(box) === want, () => `${ON}: "${want}", and it reads "${seen(box)}"`, 3000);
  const display = (box) => getComputedStyle(part(box, 'more').parentElement).display;
  const run = async (whole) => {
    const heard = [];
    const out = [];
    const box = await place(markup, { whole });
    for (const type of ['beforetoolbartoggle', 'toolbartoggle']) box.addEventListener(type, ({ detail }) => heard.push(`${type} ${detail.item.textContent} ${detail.on} ${detail.reason}`));
    await folds(box, 'a b More');
    box.querySelector('button').focus();
    await sendKeys({ press: 'ArrowRight' });
    out.push([told(box), box.getRootNode().activeElement.textContent]);
    await sendKeys({ press: 'Enter' });
    await sendKeys({ press: 'ArrowRight' });
    out.push([told(box), box.getRootNode().activeElement.textContent, box.querySelectorAll('[aria-pressed="true"]').length]);
    await sendKeys({ press: 'Enter' });
    await folds(box, 'a b c d More');
    out.push(told(box));
    box.querySelector('button').focus();
    await sendKeys({ press: 'Escape' });
    await folds(box, 'a b More');
    out.push([told(box), box.getRootNode().activeElement.textContent]);
    return [out, heard, display(box)];
  };
  const [[wholeOut, wholeHeard, wholeDisplay], [out, heard, own]] = [await run(true), await run(false)];
  expect([out, heard], ON).to.deep.equal([wholeOut, wholeHeard]);
  expect([out[1][1], out[1][2], out[3][1]], `${ON}: CONTROL, the arrow reached More, one is pressed, and Escape came back to it`).to.deep.equal(['More', 1, 'More']);
  const linked = await place(markup, { css: 'toolbar' });
  await folds(linked, 'a b More');
  expect([wholeDisplay, own, display(linked)], `${ON}: the look's row, a box with a width, and the look's row again`).to.deep.equal(['flex', 'block', 'flex']);
  /** In the document our sheet is in `@layer vera`, which it is not in a shadow root. */
  const open = document.body.appendChild(document.createElement('div'));
  made.push(open);
  open.innerHTML = markup;
  await folds(open, 'a b More');
  expect(display(open), `${ON}: CONTROL, the document with no file linked`).to.equal('block');
  const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/packages/components/toolbar/dist/vera-toolbar.css' });
  made.push(link);
  const loaded = new Promise((resolve, reject) => Object.assign(link, { onload: resolve, onerror: () => reject(new Error('no toolbar.css')) }));
  document.head.append(link);
  await loaded;
  expect(display(open), `${ON}: the document with it linked`).to.equal('flex');
});
