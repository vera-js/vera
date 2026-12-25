/**
 * **breadcrumb, pagination and steps in the engines**: each look on its marked list only, the drawn signs out of what assistive
 * technology reads, the current item told by more than color, targets of 24px, and steps in both orientations.
 */
import { expect } from '@esm-bundle/chai';
import '../../packages/components/breadcrumb/dist/development/vera-breadcrumb.js';
import '../../packages/components/pagination/dist/development/vera-pagination.js';
import '../../packages/components/steps/dist/development/vera-steps.js';
import { ON } from './engine.js';

const made = [];
afterEach(() => {
  for (const node of made.splice(0)) node.remove();
});
const place = async (markup) => {
  const box = document.body.appendChild(document.createElement('div'));
  box.style.cssText = 'inline-size:640px;font:16px/1.25 sans-serif';
  box.innerHTML = markup;
  made.push(box);
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
  return box;
};
const style = (node, pseudo) => getComputedStyle(node, pseudo);
const rect = (node) => node.getBoundingClientRect();
const crumbs = (attributes) => `<nav ${attributes} aria-label="Breadcrumb"><ol><li><a href="#a">Home</a></li><li><a href="#b">Shop</a></li><li><a href="#c" aria-current="page">Mugs</a></li></ol></nav>`;
const steps = (attributes) => `<ol ${attributes}><li data-vera-status="complete">Cart</li><li aria-current="step">Address</li><li data-vera-status="error">Payment</li><li>Done</li></ol>`;

it('breadcrumb: separators between the items, none before the first, none under look none or with no mark (CONTROL)', async () => {
  const box = await place(crumbs('data-vera-breadcrumb') + crumbs('data-vera-breadcrumb data-vera-divider="slash"') + crumbs('data-vera-breadcrumb data-vera-look="none"') + crumbs(''));
  const before = (nav) => [...nav.querySelectorAll('li')].map((li) => style(li, '::before').content !== 'none');
  const [chevron, slash, none, plain] = box.children;
  expect(before(plain), `${ON}: CONTROL, unmarked`).to.deep.equal([false, false, false]);
  expect(before(none), `${ON}: look none`).to.deep.equal([false, false, false]);
  expect(before(chevron), `${ON}: the chevron`).to.deep.equal([false, true, true]);
  expect(before(slash), `${ON}: the slash`).to.deep.equal([false, true, true]);
  expect(style(slash.querySelectorAll('li')[1], '::before').content, `${ON}: a slash is drawn`).to.contain('/');
  for (const link of chevron.querySelectorAll('a')) expect(rect(link).height, `${ON}: the target`).to.be.at.least(24);
  expect(Number(style(chevron.querySelector('[aria-current]')).fontWeight), `${ON}: the current one is heavier`).to.be.above(Number(style(chevron.querySelector('a')).fontWeight));
});

it('pagination: each target is at least 24px and the current page has an edge the others have not', async () => {
  const box = await place('<nav data-vera-pagination aria-label="Results"><ul><li><a href="#1">1</a></li><li><a href="#2" aria-current="page">2</a></li><li><button disabled>Next</button></li></ul></nav>');
  const [one, two, next] = box.querySelectorAll('a,button');
  for (const item of [one, two, next]) expect(Math.min(rect(item).width, rect(item).height), `${ON}: the target`).to.be.at.least(24);
  expect(style(two).borderTopColor, `${ON}: the edge`).to.not.equal(style(one).borderTopColor);
  expect(rect(one).top, `${ON}: one row`).to.be.closeTo(rect(two).top, 0.5);
});

it('steps: a row and a column, the states told apart by their signs, and a line from each marker to the next', async () => {
  const box = await place(steps('data-vera-steps') + steps('data-vera-steps data-vera-orientation="vertical"'));
  const [across, down] = box.children;
  const items = [...across.children];
  expect(items.every((item) => Math.abs(rect(item).top - rect(items[0]).top) < 0.5), `${ON}: a row`).to.equal(true);
  const column = [...down.children];
  expect(column.every((item, i) => i === 0 || rect(item).top >= rect(column[i - 1]).bottom - 0.5), `${ON}: a column`).to.equal(true);
  const sign = (item) => style(item, '::before').content;
  expect([sign(items[0]), style(items[0], '::before').backgroundImage.split('linear-gradient').length - 1], `${ON}: complete, two lines`).to.deep.equal(['""', 2]);
  expect(sign(items[2]), `${ON}: error`).to.contain('!');
  expect(sign(items[3]), `${ON}: CONTROL, a number`).to.contain('counter');
  expect(style(items[1], '::before').backgroundColor, `${ON}: the current one is filled`).to.not.equal(style(items[3], '::before').backgroundColor);
  expect(items.map((item) => style(item, '::after').content !== 'none'), `${ON}: lines across`).to.deep.equal([false, true, true, true]);
  expect(column.map((item) => style(item, '::after').content !== 'none'), `${ON}: lines down`).to.deep.equal([true, true, true, false]);
  /** Where the lines are: an absolute box's computed insets are used pixels. */
  const px = (node, pseudo, name) => parseFloat(style(node, pseudo)[name]);
  const width = rect(items[1]).width;
  expect(px(items[1], '::after', 'top') + 1, `${ON}: across, at the marker's middle`).to.be.closeTo(px(items[1], '::before', 'height') / 2, 1);
  expect(px(items[1], '::after', 'left'), `${ON}: across, from the middle of the one before`).to.be.closeTo(-width / 2, 1);
  expect(px(items[1], '::after', 'width'), `${ON}: across, as long as an item`).to.be.closeTo(width, 1);
  expect(px(column[1], '::after', 'left') + 1, `${ON}: down, under the marker's middle`).to.be.closeTo(px(column[1], '::before', 'width') / 2, 1);
  expect(px(column[1], '::after', 'top'), `${ON}: down, from the marker's end`).to.be.closeTo(px(column[1], '::before', 'height'), 1);
  expect(px(column[1], '::after', 'height'), `${ON}: down, to the item's end`).to.be.closeTo(rect(column[1]).height - px(column[1], '::before', 'height'), 1);
  expect(style(across).isolation, `${ON}: the markers' z-index stays inside the list`).to.equal('isolate');
});

it('a list of the author\'s inside an item is the page\'s: no look reaches it (CONTROL: the outer list has it)', async () => {
  const inner = '<ul><li><a href="#x">One</a></li><li><a href="#y" aria-current="page">Two</a></li></ul>';
  const box = await place(
    `<nav data-vera-breadcrumb aria-label="a"><ol><li><a href="#a">A</a></li><li>${inner}</li></ol></nav><nav data-vera-pagination aria-label="b"><ul><li><a href="#1">1</a></li><li>${inner}</li></ul></nav><div>${inner}</div>`,
  );
  const look = (list) => [style(list).display, style(list.querySelector('a')).display, style(list.lastElementChild, '::before').content, style(list.querySelector('[aria-current]')).fontWeight];
  const plain = look(box.querySelector('div > ul'));
  for (const nav of box.querySelectorAll('nav')) {
    expect(style(nav.firstElementChild).display, `${ON}: CONTROL, the outer list`).to.equal('flex');
    expect(look(nav.querySelector('li ul')), `${ON}: the inner one`).to.deep.equal(plain);
  }
});

/** No row reads the engine's accessibility tree (Playwright dropped it): what the engine computed for each sign is read. */
it('every drawn sign has empty alternative text where the engine takes one, and is drawn where it does not (CONTROL: a sign with none has none)', async () => {
  const box = await place(crumbs('data-vera-breadcrumb data-vera-divider="slash"') + steps('data-vera-steps'));
  const signs = [...box.querySelectorAll('*')].map((node) => style(node, '::before').content).filter((content) => !['none', 'normal', '""'].includes(content));
  expect(signs.length, `${ON}: CONTROL, signs are drawn`).to.be.at.least(4);
  const plain = document.head.appendChild(document.createElement('style'));
  made.push(plain);
  plain.textContent = '.plain-sign::before{content:"x"}';
  const bare = box.appendChild(document.createElement('i'));
  bare.className = 'plain-sign';
  expect(style(bare, '::before').content, `${ON}: CONTROL`).to.equal('"x"');
  if (CSS.supports('content', '"x" / ""')) for (const sign of signs) expect(sign, ON).to.match(/ \/ ""$/);
});

it('breadcrumb, pagination, steps: what the author hides is hidden, though the look sets a display (CONTROL: without it it shows)', async () => {
  for (const [markup, selector] of [
    ['<nav data-vera-breadcrumb aria-label="a"><ol><li><a href="#x">x</a></li></ol></nav>', 'li'],
    ['<nav data-vera-pagination aria-label="a"><ol><li><a href="#x">x</a></li></ol></nav>', 'ol'],
    ['<nav data-vera-pagination aria-label="a"><ol><li><a href="#x">x</a></li></ol></nav>', 'a'],
    ['<ol data-vera-steps role="list"><li>x</li></ol>', 'ol'],
    ['<ol data-vera-steps role="list"><li>x</li></ol>', 'li'],
  ]) {
    const box = document.body.appendChild(document.createElement('div'));
    box.innerHTML = markup;
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
    const node = box.querySelector(selector);
    expect(getComputedStyle(node).display, `${ON}: CONTROL, ${selector}`).to.not.equal('none');
    node.hidden = true;
    expect(getComputedStyle(node).display, `${ON}: ${selector}`).to.equal('none');
    box.remove();
  }
});

it('steps: a note is smaller and muted under the name, in the danger color on an error, on its own line down the side (CONTROL: the name)', async () => {
  const item = (status, note) => `<li${status}>Payment <span data-vera-part="note">${note}</span></li>`;
  const box = await place(`<ol data-vera-steps>${item('', 'Optional')}${item(' data-vera-status="error"', 'Card declined')}</ol><ol data-vera-steps data-vera-orientation="vertical">${item('', 'Optional')}</ol>`);
  const [across, down] = box.children;
  const [plain, failed] = [...across.querySelectorAll('[data-vera-part="note"]')];
  expect(parseFloat(style(plain).fontSize), ON).to.be.below(parseFloat(style(across.children[0]).fontSize));
  expect(style(failed).color, `${ON}: danger`).to.not.equal(style(plain).color);
  const note = down.querySelector('[data-vera-part="note"]');
  expect(rect(note).top, `${ON}: under the name`).to.be.at.least(rect(down.children[0]).top + parseFloat(style(note).fontSize) * 0.5);
  expect(rect(note).left, `${ON}: after the marker`).to.be.above(rect(down.children[0]).left + 10);
});

it('steps down the side: a long name stays beside its marker, with a note and without (CONTROL: it takes two lines)', async () => {
  const name = 'A step whose name is long enough to take two lines in this narrow list';
  const box = await place(`<ol data-vera-steps data-vera-orientation="vertical" style="inline-size:200px"><li>${name}</li><li>${name} <span data-vera-part="note">Optional</span></li></ol>`);
  for (const item of box.firstElementChild.children) {
    const range = document.createRange();
    range.selectNodeContents(item.firstChild);
    const lines = range.getClientRects();
    expect(lines.length, `${ON}: CONTROL, two lines`).to.be.at.least(2);
    const marker = parseFloat(style(item, '::before').blockSize);
    expect(lines[0].top - rect(item).top, `${ON}: beside the marker, not under it`).to.be.below(marker);
  }
});

it('steps: the line after a complete step is done though a hidden step comes between (CONTROL: with none hidden, and a later line not done)', async () => {
  const box = await place(steps('data-vera-steps') + '<ol data-vera-steps><li data-vera-status="complete">Cart</li><li hidden>Gift</li><li aria-current="step">Address</li><li>Done</li></ol>');
  const [plain, gapped] = box.children;
  const line = (item) => style(item, '::after').backgroundColor;
  expect(line(plain.children[1]), `${ON}: CONTROL, done`).to.not.equal(line(plain.children[3]));
  expect(line(gapped.children[2]), ON).to.equal(line(plain.children[1]));
  expect(line(gapped.children[3]), `${ON}: CONTROL, not done`).to.equal(line(plain.children[3]));
});

it('breadcrumb and steps: an item the page hides at either end takes its separator or line with it (CONTROL: before, it has them)', async () => {
  const box = await place(crumbs('data-vera-breadcrumb') + steps('data-vera-steps') + steps('data-vera-steps data-vera-orientation="vertical"'));
  const [nav, across, down] = box.children;
  const drawn = (list, pseudo) => [...list.children].filter((item) => !item.hidden).map((item) => style(item, pseudo).content !== 'none');
  const trail = nav.firstElementChild;
  expect([drawn(trail, '::before'), drawn(across, '::after'), drawn(down, '::after')], `${ON}: CONTROL`).to.deep.equal([[false, true, true], [false, true, true, true], [true, true, true, false]]);
  trail.firstElementChild.hidden = true;
  across.firstElementChild.hidden = true;
  down.lastElementChild.hidden = true;
  expect([drawn(trail, '::before'), drawn(across, '::after'), drawn(down, '::after')], ON).to.deep.equal([[false, true], [false, true, true], [true, true, false]]);
  expect(style(down.children[2]).paddingBlockEnd, `${ON}: the last that shows ends the list`).to.equal('0px');
});
