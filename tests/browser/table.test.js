/**
 * **The table in the engines: what jsdom cannot answer.** A real press and real keys, Tab into a wrapper that scrolls and past one
 * that does not, sticky cells, stripes, the sort signs, forced colors, print, and axe. Headless: never time with it.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys, sendMouse } from '@web/test-runner-commands';
import { adopt } from '../../packages/components/table/dist/development/vera-table.js';
import { ENGINE, ON } from './engine.js';
import { until } from './until.js';

const made = [];
afterEach(async () => {
  for (const node of made.splice(0)) node.remove();
  scrollTo(0, 0);
  await emulateMedia({ media: 'screen' });
  if (ENGINE?.name !== 'WebKit') await emulateMedia({ forcedColors: 'none' });
});
const place = (markup, width = 640) => {
  const box = document.body.appendChild(document.createElement('div'));
  box.style.cssText = `inline-size:${width}px;font:16px/1.25 sans-serif`;
  box.innerHTML = markup;
  made.push(box);
  return box;
};
const style = (node, pseudo) => getComputedStyle(node, pseudo);
const rect = (node) => node.getBoundingClientRect();
const press = async (node) => {
  const r = rect(node);
  await sendMouse({ type: 'click', position: [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)] });
};
const HEAD = '<caption>Orders</caption><thead><tr><th scope="col" aria-sort="ascending"><button type="button" data-vera-part="sort">Name</button></th><th scope="col" data-vera-numeric><button type="button" data-vera-part="sort">Total</button></th><th scope="col">Note</th></tr></thead>';
const rows = (count, note = 'plain') =>
  Array.from({ length: count }, (_, i) => `<tr><th scope="row">Row ${i}</th><td data-vera-numeric>${count - i}</td><td>${note}</td></tr>`).join('');
const table = (attributes = '', count = 4, note) => `<table data-vera-table ${attributes}>${HEAD}<tbody>${rows(count, note)}</tbody></table>`;
const names = (box) => [...box.querySelectorAll('tbody th')].map((th) => th.textContent.slice(4)).join('');

it('a press on the text of the button sorts, and so does a key; focus stays on the button', async () => {
  const box = place(table());
  const button = box.querySelectorAll('button')[1];
  expect(names(box), `${ON}: CONTROL, as written`).to.equal('0123');
  await press(button);
  await until(() => names(box) === '3210', `${ON}: the press`, 2000);
  button.focus();
  await sendKeys({ press: 'Space' });
  await until(() => names(box) === '0123', `${ON}: the key`, 2000);
  expect(document.activeElement === button, ON).to.equal(true);
  /** Firefox 159 draws no ring on a button that a press focused until Tab has moved focus. */
  await sendKeys({ press: 'Shift+Tab' });
  button.focus();
  expect(style(button).outlineStyle, `${ON}: the ring`).to.equal('solid');
  expect(Math.min(rect(button).width, rect(button).height), `${ON}: the target`).to.be.at.least(24);
});

it('Tab stops at a wrapper that scrolls, which the arrows then move, and passes one that does not (CONTROL)', async () => {
  const bare = '<table data-vera-table><caption>Wide</caption><tbody><tr><td><div style="width:1200px">wide</div></td></tr></tbody></table>';
  const box = place(
    `<button id="before">before</button><div data-vera-table-scroll id="narrow"><table data-vera-table><caption>Narrow</caption><tbody><tr><td>x</td></tr></tbody></table></div>` +
      `<div data-vera-table-scroll id="wide">${bare}</div><button id="after">after</button>`,
    400,
  );
  const [narrow, wide] = ['#narrow', '#wide'].map((id) => box.querySelector(id));
  expect(wide.scrollWidth, `${ON}: CONTROL, it overflows`).to.be.above(wide.clientWidth);
  expect(narrow.scrollWidth, `${ON}: CONTROL, it does not`).to.equal(narrow.clientWidth);
  box.querySelector('#before').focus();
  await sendKeys({ press: 'Tab' });
  await until(() => document.activeElement === wide, `${ON}: focus on the wide wrapper`, 2000);
  expect(wide.getAttribute('role'), ON).to.equal('region');
  expect(document.getElementById(wide.getAttribute('aria-labelledby')), `${ON}: named by its caption`).to.equal(wide.querySelector('caption'));
  expect(narrow.hasAttribute('tabindex'), ON).to.equal(false);
  expect(style(wide).outlineStyle, `${ON}: the ring`).to.equal('solid');
  /** Chromium 159, headless, may hold back the first scrolls of a page: in one reading two presses moved nothing and the third had all three. */
  for (let i = 0; i < 6 && wide.scrollLeft === 0; i++) {
    await sendKeys({ press: 'ArrowRight' });
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  expect(wide.scrollLeft, `${ON}: the arrows scroll it`).to.be.above(0);
  wide.querySelector('td div').style.width = '10px';
  expect(wide.scrollWidth, `${ON}: CONTROL, it fits now`).to.equal(wide.clientWidth);
  box.querySelector('#after').focus();
  await sendKeys({ press: 'Shift+Tab' });
  await until(() => !wide.hasAttribute('tabindex'), `${ON}: the stop is gone`, 2000);
  expect(wide.hasAttribute('role') || wide.hasAttribute('aria-labelledby'), ON).to.equal(false);
});

it('a sticky header and first column stay while the wrapper scrolls, over an opaque background; without data-vera-sticky they go (CONTROL)', async () => {
  for (const dir of ['ltr', 'rtl']) {
    const wide = '<div style="width:900px">long</div>';
    const markup = (attributes) => `<div data-vera-table-scroll dir="${dir}" style="max-block-size:150px">${table(attributes, 30, wide)}</div>`;
    const box = place(markup('data-vera-sticky="header column" data-vera-zebra') + markup(''), 400);
    const read = (wrapper) => {
      const edge = rect(wrapper);
      const start = (node) => Math.round(dir === 'ltr' ? rect(node).left - edge.left : edge.right - rect(node).right);
      const cell = wrapper.querySelectorAll('tbody th')[15];
      return { top: Math.round(rect(wrapper.querySelector('thead')).top - edge.top), start: start(cell), corner: start(wrapper.querySelector('thead th')) };
    };
    const [stuck, plain] = box.children;
    for (const wrapper of [stuck, plain]) wrapper.scrollTo(dir === 'ltr' ? 200 : -200, 300);
    expect([stuck.scrollTop, Math.abs(stuck.scrollLeft)], `${ON}: ${dir}, CONTROL, scrolled`).to.deep.equal([300, 200]);
    expect(read(plain).top, `${ON}: ${dir}, CONTROL`).to.be.below(-50);
    expect(read(plain).start, `${ON}: ${dir}, CONTROL`).to.be.below(-50);
    const at = read(stuck);
    for (const [name, value] of Object.entries(at)) {
      /** A scrollbar at the start edge (right to left, in some engines) is inside the wrapper's box: at most 20px. */
      expect(value, `${ON}: ${dir} ${name}`).to.be.within(0, 20);
    }
    for (const cell of [...stuck.querySelectorAll('tbody th')].slice(14, 16).concat(stuck.querySelector('thead th')))
      expect(style(cell).backgroundColor, `${ON}: opaque`).to.not.match(/rgba\(.*, 0\)|transparent/);
    /** What is on top where the header and the column cross: the header's own cell. */
    const corner = rect(stuck.querySelector('thead th'));
    const hit = document.elementFromPoint(corner.left + corner.width / 2, corner.top + corner.height / 2);
    expect(hit.closest('thead'), `${ON}: ${dir}, the corner is the header's`).to.not.equal(null);
    box.remove();
  }
});

it('stripes count the rows that show; numbers align at the end; densities and borders differ from the plain table (CONTROL)', async () => {
  const box = place(table('data-vera-zebra', 5) + table());
  const [striped, plain] = box.children;
  const paint = (at) => [...at.tBodies[0].rows].map((row) => style(row).backgroundImage + style(row).backgroundColor);
  expect(new Set(paint(plain)).size, `${ON}: CONTROL, no stripes`).to.equal(1);
  const before = paint(striped);
  expect([before[0] === before[1], before[1] === before[3]], ON).to.deep.equal([false, true]);
  striped.tBodies[0].rows[1].hidden = true;
  expect(paint(striped)[2], `${ON}: the third row is the second that shows`).to.equal(before[1]);
  const cell = (at, n) => at.tBodies[0].rows[0].cells[n];
  expect([style(cell(plain, 1)).textAlign, style(cell(plain, 2)).textAlign], ON).to.deep.equal(['end', 'start']);
  const height = () => rect(cell(plain, 1)).height;
  const usual = height();
  plain.dataset.veraDensity = 'compact';
  expect(height(), `${ON}: compact`).to.be.below(usual);
  plain.dataset.veraDensity = 'comfortable';
  expect(height(), `${ON}: comfortable`).to.be.above(usual);
  const edges = () => [style(cell(plain, 1)).borderInlineEndWidth, style(cell(plain, 1)).borderBlockEndWidth];
  expect(edges(), `${ON}: a line under each row`).to.deep.equal(['0px', '1px']);
  plain.dataset.veraBorders = 'all';
  expect(edges(), `${ON}: all`).to.deep.equal(['1px', '1px']);
  plain.dataset.veraBorders = 'none';
  expect(edges(), `${ON}: none`).to.deep.equal(['0px', '0px']);
});

it('a stripe in a translucent color is still opaque under a stuck cell (CONTROL: the color is translucent)', async () => {
  const box = place(table('data-vera-sticky="column" data-vera-zebra'), 400);
  box.style.setProperty('--vera-hover', 'rgba(0, 0, 0, 0.1)');
  const cell = box.querySelector('tbody tr:nth-child(2) > :first-child');
  expect(style(cell).backgroundImage, `${ON}: CONTROL`).to.contain('0.1');
  expect(style(cell).backgroundColor, ON).to.match(/^rgb\(/);
});

it('the look changes no display of the table: every box is as an unmarked table has it; look none, and a table in a cell, get none of it (CONTROL)', () => {
  const inner = `<table><tbody><tr><td>x</td></tr></tbody></table>`;
  const box = place(table('data-vera-zebra data-vera-sticky="header column" data-vera-borders="all"', 2, inner) + table('data-vera-look="none"') + `<table>${HEAD}<tbody>${rows(2)}</tbody></table>`);
  const [marked, none, plain] = box.children;
  const parts = ['caption', 'thead', 'tbody', 'thead tr', 'tbody tr', 'thead th', 'tbody th', 'tbody td'];
  const displays = (at) => [at, ...parts.map((part) => at.querySelector(part))].map((node) => style(node).display);
  expect(displays(plain)[0], `${ON}: CONTROL`).to.equal('table');
  expect(displays(marked), ON).to.deep.equal(displays(plain));
  const padding = (cell) => style(cell).paddingInlineStart;
  const usual = padding(plain.querySelector('tbody td'));
  expect(padding(marked.querySelector('tbody td')), `${ON}: CONTROL, the look is there`).to.not.equal(usual);
  expect([padding(none.querySelector('tbody td')), padding(marked.querySelector('td td'))], ON).to.deep.equal([usual, usual]);
});

const USUAL = '<table><tbody><tr><td>x</td></tr></tbody></table>';
const cellPadding = (at) => style(at.querySelector('tbody td')).paddingInlineStart;

it('look none drops the look on the table and from any ancestor; no attribute keeps it (CONTROL)', () => {
  const box = place(`<div>${table()}</div><div data-vera-look="none"><div>${table()}</div></div><div>${table('data-vera-look="none"')}</div>${USUAL}`);
  const [plain, around, own, usual] = [...box.querySelectorAll(':scope > div table, :scope > table')].map(cellPadding);
  expect(plain, `${ON}: CONTROL, the look is on`).to.not.equal(usual);
  expect([own, around], `${ON}: the table's own switch, then an ancestor's`).to.deep.equal([usual, usual]);
});

it('an engine without style queries keeps the look under a switched-off ancestor, and the table\'s own switch still drops it', () => {
  /** The table's own layer, inside the one every component's look is in. */
  const layer = document.adoptedStyleSheets.flatMap((sheet) => [...sheet.cssRules]).flatMap((rule) => [...(rule.cssRules ?? [])]).find((rule) => rule instanceof CSSLayerBlockRule && rule.name === 'vera');
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(layer.cssText);
  const rules = sheet.cssRules[0].cssRules;
  const queries = [...rules].flatMap((rule, i) => (/^@container style\(/.test(rule.cssText) ? [i] : []));
  expect(queries.length, `${ON}: CONTROL, the look carries one style query`).to.equal(1);
  const host = place('');
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<div data-vera-look="none">${table()}</div>${table('data-vera-look="none"')}${table()}${USUAL}`;
  root.adoptedStyleSheets = [sheet];
  const [around, own, plain, usual] = [...root.querySelectorAll('table')].map(cellPadding);
  expect(plain, `${ON}: CONTROL, the look is on in the copy`).to.not.equal(usual);
  expect(around, `${ON}: CONTROL, the full copy drops the look from the ancestor`).to.equal(usual);
  sheet.cssRules[0].deleteRule(queries[0]);
  const [aroundOld, ownOld, plainOld] = [...root.querySelectorAll('table')].map(cellPadding);
  expect(plainOld, `${ON}: CONTROL, the look is on`).to.not.equal(usual);
  expect([aroundOld, ownOld], `${ON}: the ancestor's switch is inert, the table's own works`).to.deep.equal([plainOld, usual]);
  expect(own, ON).to.equal(usual);
});

it('an author rule wins over the look, a :where() one too; an author layer wins once declared after vera (CONTROL: undeclared, it loses)', () => {
  const box = place(`<style>:where(.author-wins td){padding-inline-start:3px}@layer mine{:where(.author-layer td){padding-inline-start:5px}}</style>${table('class="author-wins"')}${table('class="author-layer"')}${table()}`);
  const [where, layered, plain] = [...box.querySelectorAll('table')].map(cellPadding);
  expect(where, `${ON}: a zero-specificity author rule`).to.equal('3px');
  expect(layered, `${ON}: CONTROL, an author layer declared before vera loses`).to.equal(plain);
  box.querySelector('style').prepend('@layer vera, mine;');
  expect(cellPadding(box.querySelectorAll('table')[1]), `${ON}: declared after vera, it wins`).to.equal('5px');
});

it('the sign is both triangles where a column can be sorted and one where it is, as wide, so nothing moves; a hidden button is hidden', async () => {
  const box = place(table());
  const [name, total] = box.querySelectorAll('button');
  /** The upper half of the two, the lower, or both, by which is filled. */
  const sign = (button) => {
    const { backgroundImage: fill } = style(button, '::after');
    return fill === 'none' ? 'both' : fill.startsWith('linear-gradient(rgba(0, 0, 0, 0)') ? 'down' : 'up';
  };
  expect(sign(name), `${ON}: ascending`).to.equal('up');
  expect(sign(total), `${ON}: can be sorted`).to.equal('both');
  const width = rect(total).width;
  await press(total);
  await until(() => total.parentElement.getAttribute('aria-sort') === 'ascending', `${ON}: sorted`, 2000);
  expect(rect(total).width, ON).to.be.closeTo(width, 0.5);
  await press(total);
  await until(() => sign(total) === 'down', `${ON}: descending`, 2000);
  expect(rect(name).width, `${ON}: CONTROL, it is shown`).to.be.above(0);
  name.hidden = true;
  expect(rect(name).width, ON).to.equal(0);
});

it('a selected row is tinted (CONTROL: the next one is not), also in a shadow root after adopt', async () => {
  const markup = `<table data-vera-table><tbody>${'<tr><td><input type="checkbox" data-vera-part="row-check" aria-label="Pick"></td></tr>'.repeat(2)}</tbody></table>`;
  const box = place('<div></div>');
  const root = box.firstElementChild.attachShadow({ mode: 'open' });
  adopt(root);
  root.innerHTML = markup;
  let told = 0;
  root.addEventListener('tableselect', () => told++);
  const [first, second] = root.querySelectorAll('tr');
  expect(style(first).backgroundColor, `${ON}: CONTROL`).to.equal(style(second).backgroundColor);
  await press(root.querySelector('input'));
  await until(() => told === 1, `${ON}: tableselect`, 2000);
  expect(style(first).backgroundColor, ON).to.not.equal(style(second).backgroundColor);
});

it('forced colors: a table with no borders still has a line under each row (CONTROL: none without them)', async function () {
  if (ENGINE?.name === 'WebKit') this.skip();
  const box = place(table('data-vera-borders="none" data-vera-zebra'));
  const line = () => style(box.querySelector('tbody td')).borderBlockEndWidth;
  expect(line(), `${ON}: CONTROL`).to.equal('0px');
  await emulateMedia({ forcedColors: 'active' });
  expect(matchMedia('(forced-colors: active)').matches, `${ON}: CONTROL, emulated`).to.equal(true);
  expect(line(), ON).to.equal('1px');
});

it('print: nothing scrolls or sticks, and only the sorted column keeps its sign (CONTROL: on screen they do)', async () => {
  const box = place(`<div data-vera-table-scroll>${table('data-vera-sticky="header column"')}</div>`);
  const read = () => [
    style(box.firstElementChild).overflowX,
    style(box.querySelector('thead')).position,
    style(box.querySelector('tbody th')).position,
    ...[...box.querySelectorAll('button')].map((button) => style(button, '::after').content !== 'none'),
  ];
  expect(read(), `${ON}: CONTROL`).to.deep.equal(['auto', 'sticky', 'sticky', true, true]);
  await emulateMedia({ media: 'print' });
  expect(matchMedia('print').matches, `${ON}: CONTROL, emulated`).to.equal(true);
  expect(read(), ON).to.deep.equal(['visible', 'static', 'static', true, false]);
});

it('axe finds nothing in a sorted, selectable table in a wrapper that scrolls (CONTROL: it sees a checkbox with no name)', async () => {
  if (window.axe === undefined)
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/node_modules/axe-core/axe.min.js';
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  const box = place(
    `<button id="start">start</button><div data-vera-table-scroll><table data-vera-table data-vera-zebra data-vera-sticky="column"><caption>Orders</caption><thead><tr>` +
      '<th scope="col"><input type="checkbox" data-vera-part="all-check" aria-label="Select all orders"></th><th scope="col" aria-sort="ascending"><button type="button" data-vera-part="sort">Name</button></th></tr></thead>' +
      '<tbody><tr><td><input type="checkbox" data-vera-part="row-check" aria-label="Ada"></td><td><div style="width:900px">Ada</div></td></tr></tbody></table></div>',
    400,
  );
  box.querySelector('#start').focus();
  await sendKeys({ press: 'Tab' });
  await until(() => box.querySelector('[data-vera-table-scroll]').getAttribute('role') === 'region', `${ON}: CONTROL, the wrapper is a region`, 2000);
  const found = async () => (await window.axe.run(box)).violations.map((violation) => `${violation.id}: ${violation.nodes.length}`);
  expect(await found(), ON).to.deep.equal([]);
  box.querySelector('tbody input').removeAttribute('aria-label');
  expect((await found()).join(), `${ON}: CONTROL`).to.contain('label: 1');
});

it('with the first column hidden the next one sticks (CONTROL: before, the first does and it does not)', () => {
  const box = place(table('data-vera-sticky="column"'));
  const [first, second] = box.querySelector('tbody tr').cells;
  expect([style(first).position, style(second).position], `${ON}: CONTROL`).to.deep.equal(['sticky', 'static']);
  for (const row of box.querySelectorAll('tr')) row.cells[0].hidden = true;
  expect(style(second).position, ON).to.equal('sticky');
});

it("a column's handle gets no look and no key from this entry alone: @vera-components/table/resize is its own", async () => {
  const box = place(table());
  const header = box.querySelector('th');
  header.insertAdjacentHTML('beforeend', '<span data-vera-part="resize" role="separator" tabindex="0" aria-orientation="vertical" aria-valuenow="0" aria-label="Width">|</span>');
  const handle = header.lastElementChild;
  const { width } = rect(header);
  expect([style(handle).position, style(header).position, style(handle).cursor === 'col-resize'], ON).to.deep.equal(['static', 'static', false]);
  let keys = 0;
  handle.addEventListener('keydown', () => keys++);
  handle.focus();
  await sendKeys({ press: 'ArrowRight' });
  await until(() => keys === 1, `${ON}: CONTROL, the key reached it`, 2000);
  expect([rect(header).width, handle.getAttribute('aria-valuenow'), box.querySelector('table').hasAttribute('style')], ON).to.deep.equal([width, '0', false]);
});
