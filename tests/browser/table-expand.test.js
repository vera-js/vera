/**
 * **A row's detail rows in the engines**: a real press and a real key, the box a closed row has not, what until-found would do
 * there, stripes, the button's sign, print, and the sheet's rules for a page with no script. Headless: never time with it.
 */
import { expect } from '@esm-bundle/chai';
import { emulateMedia, sendKeys, sendMouse } from '@web/test-runner-commands';
import '../../packages/components/table/dist/development/vera-table.js';
import { ON } from './engine.js';
import { until } from './until.js';

const made = [];
afterEach(async () => {
  for (const node of made.splice(0)) node.remove();
  await emulateMedia({ media: 'screen' });
});
const row = (name) =>
  `<tr><td><button type="button" data-vera-part="expand" aria-expanded="false" aria-label="Details of ${name}"></button></td><td>${name}</td></tr>` +
  `<tr data-vera-part="detail" hidden><td colspan="2">More of ${name}</td></tr>`;
const table = (attributes = '') =>
  `<table data-vera-table ${attributes}><caption>Orders</caption><thead><tr><th scope="col">Details</th><th scope="col">Name</th></tr></thead><tbody>${['a', 'b', 'c', 'd'].map(row).join('')}</tbody></table>`;
const place = (markup) => {
  const box = document.body.appendChild(document.createElement('div'));
  box.innerHTML = markup;
  made.push(box);
  return { box, button: box.querySelector('button'), detail: box.querySelector('[data-vera-part="detail"]') };
};
const style = (node, pseudo) => getComputedStyle(node, pseudo);
const height = (node) => node.getBoundingClientRect().height;

it('a press opens the row and a key closes it, with focus still on the button', async () => {
  const { button, detail } = place(table());
  expect(height(detail), `${ON}: CONTROL, closed`).to.equal(0);
  const { left, top, width, height: tall } = button.getBoundingClientRect();
  expect(Math.min(width, tall), `${ON}: the target`).to.be.at.least(24);
  await sendMouse({ type: 'click', position: [Math.round(left + width / 2), Math.round(top + tall / 2)] });
  await until(() => height(detail) > 0, `${ON}: open`, 2000);
  expect(style(detail).display, `${ON}: a row still`).to.equal('table-row');
  button.focus();
  await sendKeys({ press: 'Space' });
  await until(() => height(detail) === 0, `${ON}: closed`, 2000);
  expect(document.activeElement === button, ON).to.equal(true);
});

it('hidden="until-found" leaves a table row in view, which is why a closed one is plain hidden (CONTROL: that hides it)', () => {
  const { detail } = place(table());
  expect(height(detail), `${ON}: CONTROL`).to.equal(0);
  detail.setAttribute('hidden', 'until-found');
  expect(height(detail), ON).to.be.above(0);
});

it('opening a row moves no stripe', () => {
  const { box, button } = place(table('data-vera-zebra'));
  const paint = () => [...box.querySelectorAll('tbody > tr:not([data-vera-part])')].map((each) => style(each).backgroundImage);
  const before = paint();
  expect(before[0], `${ON}: CONTROL, there are stripes`).to.not.equal(before[1]);
  button.click();
  expect(height(box.querySelector('[data-vera-part="detail"]')), `${ON}: CONTROL, open`).to.be.above(0);
  expect(paint(), ON).to.deep.equal(before);
});

it('the sign is a plus, then a minus as wide; a hidden button is hidden', () => {
  const { button } = place(table());
  const sign = () => [style(button, '::before').content.includes('+'), style(button, '::before').borderTopStyle];
  expect(sign(), ON).to.deep.equal([true, 'none']);
  const { width } = button.getBoundingClientRect();
  button.click();
  expect(sign(), ON).to.deep.equal([false, 'solid']);
  expect(button.getBoundingClientRect().width, ON).to.be.closeTo(width, 0.5);
  button.hidden = true;
  expect(style(button).display, ON).to.equal('none');
});

it('on paper an open row prints and a closed one does not, and the signs go', async () => {
  const { box, button } = place(table());
  button.click();
  const read = () => [...[...box.querySelectorAll('[data-vera-part="detail"]')].slice(0, 2).map((each) => height(each) > 0), style(button, '::before').content !== 'none'];
  expect(read(), `${ON}: CONTROL`).to.deep.equal([true, false, true]);
  await emulateMedia({ media: 'print' });
  expect(matchMedia('print').matches, `${ON}: CONTROL, emulated`).to.equal(true);
  expect(read(), ON).to.deep.equal([true, false, false]);
});

/** Scripting cannot be turned off under a test, so the rules are read with the query answered: a copy of the sheet that asks for `all`. */
it('where scripting is off a closed row shows and its button goes, with the look off too; a submit button stays (CONTROL: with scripting it is closed)', () => {
  /** The table's own layer, inside the one every component's look is in. */
  const layer = document.adoptedStyleSheets.flatMap((sheet) => [...sheet.cssRules]).flatMap((rule) => [...(rule.cssRules ?? [])]).find((rule) => rule instanceof CSSLayerBlockRule && rule.name === 'vera');
  const text = layer.cssText;
  expect(text.split(/\(scripting: ?none\)/).length, `${ON}: CONTROL, the sheet asks once`).to.equal(2);
  const { box } = place('');
  const root = box.attachShadow({ mode: 'open' });
  root.innerHTML = `${table()}<div data-vera-look="none">${table()}</div>`;
  const sheet = new CSSStyleSheet();
  root.adoptedStyleSheets = [sheet];
  const tables = [...root.querySelectorAll('table')];
  for (const each of tables) each.querySelectorAll('button')[1].type = 'submit';
  const read = () => tables.map((each) => [style(each.querySelector('[data-vera-part="detail"]')).display, ...[...each.querySelectorAll('button')].slice(0, 2).map((button) => style(button).display !== 'none')]);
  sheet.replaceSync(text);
  expect(read(), `${ON}: CONTROL`).to.deep.equal(Array(2).fill(['none', true, true]));
  sheet.replaceSync(text.replace(/\(scripting: ?none\)/, 'all'));
  expect(read(), ON).to.deep.equal(Array(2).fill(['table-row', false, true]));
});
