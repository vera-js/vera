/**
 * **A column's handle in the engines**: a real drag over a real table, where the widths are written, right to left, Escape, the
 * bounds, a long word, the widths served, and a double click. Headless: never time with it.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { syncStacked } from '../../packages/components/table/dist/development/vera-table.js';
import { adopt } from '../../packages/components/table/dist/development/vera-table-resize.js';
import { ON } from './engine.js';
import { frames, until } from './until.js';

let box;
afterEach(async () => {
  await sendMouse({ type: 'up' });
  box?.remove();
});
const HANDLE = '<span data-vera-part="resize" role="separator" tabindex="0" aria-orientation="vertical" aria-valuenow="0" aria-label="Width"></span>';
const place = ({ attributes = '', cols = '', dir = 'ltr', style = '', width = 600, word = 'one' } = {}) => {
  box = document.body.appendChild(document.createElement('div'));
  box.style.cssText = `inline-size:${width}px;font:16px/1.25 sans-serif`;
  box.innerHTML =
    `<div data-vera-table-scroll dir="${dir}"><table data-vera-table ${attributes}><caption>Orders</caption>${cols}<thead><tr>` +
    `<th scope="col" style="${style}"><button type="button" data-vera-part="sort">Name</button>${HANDLE}</th><th scope="col">Note</th><th scope="col">Total</th></tr></thead>` +
    `<tbody><tr><td>${word}</td><td>some words</td><td>3</td></tr><tr><td>a</td><td>b</td><td>1</td></tr></tbody></table></div>`;
  const table = box.querySelector('table');
  const heard = [];
  table.addEventListener('tableresize', ({ detail }) => heard.push(detail));
  const headers = [...table.tHead.rows[0].cells];
  return { table, headers, heard, handle: box.querySelector('[data-vera-part="resize"]'), widths: () => headers.map((cell) => cell.getBoundingClientRect().width) };
};
const grab = async (handle, dx) => {
  const { left, top, width, height } = handle.getBoundingClientRect();
  const [x, y] = [Math.round(left + width / 2), Math.round(top + height / 2)];
  await sendMouse({ type: 'move', position: [x, y] });
  await sendMouse({ type: 'down' });
  await sendMouse({ type: 'move', position: [x + Math.round(dx / 2), y] });
  await sendMouse({ type: 'move', position: [x + dx, y] });
};
/** To 2 pixels from the window's left edge: past any bound of the first column, and not out of the window, where Firefox tells no `pointerup`. */
const allTheWay = (handle) => {
  const { left, width } = handle.getBoundingClientRect();
  return 2 - Math.round(left + width / 2);
};
const near = (read, want, what) => expect(Math.abs(read - want), `${ON}: ${what}, read ${read}, not ${want}`).to.be.at.most(1);

for (const [name, options] of [
  ['with no <col>, on the first header row', {}],
  ['on the <col>s', { cols: '<colgroup><col><col><col></colgroup>' }],
  ['with every border', { attributes: 'data-vera-borders="all"' }],
  ['with the look off', { attributes: 'data-vera-look="none"' }],
])
  it(`a drag changes its own column and the table by its travel, and no other column: ${name}`, async () => {
    const { table, handle, headers, heard, widths } = place(options);
    if (options.attributes === 'data-vera-look="none"') handle.style.cssText = 'display:inline-block;width:9px;height:20px';
    const before = widths();
    const across = table.getBoundingClientRect().width;
    await grab(handle, 60);
    await sendMouse({ type: 'up' });
    await until(() => heard.length === 1, `${ON}: tableresize`, 2000);
    const after = widths();
    near(after[0], before[0] + 60, 'its own');
    near(after[1], before[1], 'the next');
    near(after[2], before[2], 'the last');
    near(table.getBoundingClientRect().width, across + 60, 'the table');
    expect(heard[0].widths, ON).to.deep.equal(after.map(Math.round));
    expect([heard[0].header === headers[0], heard[0].width], ON).to.deep.equal([true, Math.round(after[0])]);
    expect(headers.map((cell) => cell.style.width === ''), `${ON}: where`).to.deep.equal(Array(3).fill(options.cols !== undefined));
    expect(handle.getAttribute('aria-valuenow'), ON).to.equal(String(Math.round(after[0])));
  });

it('a drag sorts nothing (CONTROL: a press on the button does)', async () => {
  const { table, handle, heard } = place();
  const first = () => table.tBodies[0].rows[0].cells[0].textContent;
  await grab(handle, 40);
  await sendMouse({ type: 'up' });
  await until(() => heard.length === 1, `${ON}: tableresize`, 2000);
  await frames(2);
  expect(first(), ON).to.equal('one');
  table.querySelector('button').click();
  expect(first(), `${ON}: CONTROL`).to.equal('a');
});

it('right to left the handle is at the left, and a drag to the left widens the column', async () => {
  const { handle, headers, heard, widths } = place({ dir: 'rtl' });
  const [before] = widths();
  near(handle.getBoundingClientRect().left, headers[0].getBoundingClientRect().left, 'at the end');
  await grab(handle, -50);
  await sendMouse({ type: 'up' });
  await until(() => heard.length === 1, `${ON}: tableresize`, 2000);
  near(widths()[0], before + 50, 'wider');
});

it('Escape in a drag puts every column back and tells nothing', async () => {
  const { table, handle, heard, widths } = place();
  const before = widths();
  await grab(handle, 60);
  near(widths()[0], before[0] + 60, 'CONTROL, it moved');
  await sendKeys({ press: 'Escape' });
  expect(widths(), ON).to.deep.equal(before);
  expect([table.style.tableLayout, table.style.width, heard.length], ON).to.deep.equal(['', '', 0]);
});

it('a drag stops at the header\'s bounds, and at 40 pixels with none; a long word wraps in its column', async () => {
  for (const sizing of ['content-box', 'border-box']) {
    const { handle, headers, heard, widths } = place({ style: `min-width:120px;box-sizing:${sizing}` });
    const { paddingLeft, paddingRight, borderLeftWidth, borderRightWidth } = getComputedStyle(headers[0]);
    const rims = [paddingLeft, paddingRight, borderLeftWidth, borderRightWidth].reduce((sum, each) => sum + parseFloat(each), 0);
    expect(rims, `${ON}: CONTROL`).to.be.above(1);
    await grab(handle, allTheWay(handle));
    await sendMouse({ type: 'up' });
    await until(() => heard.length === 1, `${ON}: tableresize`, 2000);
    near(widths()[0], sizing === 'border-box' ? 120 : 120 + rims, `its min-width, ${sizing}`);
    expect(handle.getAttribute('aria-valuemin'), `${ON}: ${sizing}`).to.equal(String(Math.round(widths()[0])));
    box.remove();
  }
  const bare = place({ word: 'incomprehensibilities' });
  await grab(bare.handle, allTheWay(bare.handle));
  await sendMouse({ type: 'up' });
  await until(() => bare.heard.length === 1, `${ON}: tableresize`, 2000);
  near(bare.widths()[0], 40, 'none');
  const cell = bare.table.tBodies[0].rows[0].cells[0];
  const range = document.createRange();
  range.selectNodeContents(cell);
  expect(range.getBoundingClientRect().right, `${ON}: inside its cell`).to.be.at.most(cell.getBoundingClientRect().right + 1);
});

it('real keys widen it with the focus on the handle, which shows it; a double click gives every column back', async () => {
  const { table, handle, heard, widths } = place();
  const before = widths();
  box.querySelector('button').focus();
  await sendKeys({ press: 'Tab' });
  expect(document.activeElement === handle, `${ON}: Tab reaches it`).to.equal(true);
  expect(getComputedStyle(handle).outlineStyle, `${ON}: the ring`).to.equal('solid');
  await sendKeys({ press: 'ArrowRight' });
  await until(() => heard.length === 1, `${ON}: the key`, 2000);
  near(widths()[0], before[0] + 10, 'by the key');
  handle.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
  expect(widths(), ON).to.deep.equal(before);
  expect([table.style.tableLayout, heard[1].widths], ON).to.deep.equal(['', []]);
});

it('the widths told, served as the README has it, are the widths shown', async () => {
  const { handle, heard } = place();
  await grab(handle, 70);
  await sendMouse({ type: 'up' });
  await until(() => heard.length === 1, `${ON}: tableresize`, 2000);
  const { widths: saved } = heard[0];
  box.remove();
  const { widths } = place({
    attributes: `style="table-layout:fixed;width:${saved.reduce((sum, each) => sum + each, 0)}px;overflow-wrap:break-word"`,
    cols: `<colgroup>${saved.map((each) => `<col style="width:${each}px">`).join('')}</colgroup>`,
  });
  widths().forEach((read, i) => near(read, saved[i], `column ${i}`));
});

it('a resized table still stacks inside a narrow wrapper, with no handle (CONTROL: wide, it is there)', () => {
  const { table, handle } = place({ attributes: 'data-vera-stacked style="table-layout:fixed;width:700px"' });
  syncStacked(table);
  expect(getComputedStyle(handle).display, `${ON}: CONTROL`).to.not.equal('none');
  box.style.inlineSize = '320px';
  expect(getComputedStyle(handle).display, ON).to.equal('none');
  expect(table.getBoundingClientRect().width, ON).to.be.at.most(320);
});

it('a stuck first column stays stuck with a handle in its header, though this sheet came last (CONTROL: another header is relative)', () => {
  const { headers, handle } = place({ attributes: 'data-vera-sticky="column"' });
  headers[1].insertAdjacentHTML('beforeend', HANDLE);
  expect(headers.slice(0, 2).map((cell) => getComputedStyle(cell).position), ON).to.deep.equal(['sticky', 'relative']);
  near(handle.getBoundingClientRect().right, headers[0].getBoundingClientRect().right, 'the handle at its end');
});

it('in a shadow root: nothing before adopt (CONTROL), then a key acts once, however often it is adopted', async () => {
  const { table } = place();
  const root = box.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
  root.append(table);
  const heard = [];
  table.addEventListener('tableresize', ({ detail }) => heard.push(detail.widths.length));
  const handle = root.querySelector('[data-vera-part="resize"]');
  const quiet = (event) => event.preventDefault();
  handle.focus();
  root.addEventListener('keydown', quiet);
  await sendKeys({ press: 'ArrowRight' });
  root.removeEventListener('keydown', quiet);
  expect([heard.length, handle.getAttribute('aria-valuenow'), getComputedStyle(handle).position], `${ON}: CONTROL`).to.deep.equal([0, '0', 'static']);
  handle.blur();
  adopt(root);
  adopt(root);
  expect(getComputedStyle(handle).position, `${ON}: its sheet`).to.equal('absolute');
  handle.focus();
  await sendKeys({ press: 'ArrowRight' });
  await until(() => heard.length > 0, `${ON}: the key`, 2000);
  await frames(2);
  expect(heard, ON).to.deep.equal([3]);
});
