/**
 * **<vera-repeater> in the three engines**: names, radios and typed values through add, remove, undo and moves; focus after each; the
 * ends; Enter in a field; a nested one; and the buttons given back.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import '../../packages/components/repeater/dist/development/vera-repeater.js';
import { ON } from './engine.js';
import { until } from './until.js';

const said = () => [...document.querySelectorAll('[data-vera-announce] > div')].map((node) => node.textContent);
const row = (index, value = '', id = `n${index}`) =>
  `<li><fieldset><legend>Item <span data-vera-part="number">${index + 1}</span></legend><input id="${id}" name="items[${index}][name]" value="${value}">
    <input type="radio" name="items[${index}][size]" value="s"><input type="radio" name="items[${index}][size]" value="l" checked>
    <button name="do" value="e" data-vera-part="earlier">E</button><button name="do" value="l" data-vera-part="later">L</button><button name="do" value="remove:${index}" data-vera-part="remove">R</button></fieldset></li>`;

let box;
let form;
let host;
let changes;
const rows = () => [...host.querySelector('ol').children];
const names = () => rows().map((each) => each.querySelector('input').name);
const values = () => rows().map((each) => each.querySelector('input').value);
const sizes = () => rows().map((each) => each.querySelector('[type="radio"]:checked')?.value ?? 'none');
const part = (name, at = null) => (at === null ? host : rows()[at]).querySelector(`[data-vera-part="${name}"]`);
const place = async (attributes = '', count = 3) => {
  box.innerHTML = `<form><vera-repeater name="items" ${attributes}><ol>${['a', 'b', 'c', 'd'].slice(0, count).map((value, i) => row(i, value)).join('')}</ol>
    <template>${row(0, '', '{id}')}</template><button name="do" value="add" data-vera-part="add">A</button><button type="button" data-vera-part="undo" hidden>U</button></vera-repeater><button id="send">Send</button></form>`;
  form = box.firstElementChild;
  host = form.firstElementChild;
  await until(() => part('add').type === 'button', 'the buttons to be served', 4000);
};
beforeEach(() => {
  changes = [];
  box = document.body.appendChild(document.createElement('div'));
  box.addEventListener('repeaterchange', (event) => changes.push([event.detail.kind, event.detail.index]));
});
afterEach(() => {
  box.remove();
  for (const live of document.querySelectorAll('[data-vera-announce]')) live.replaceChildren();
});

it('add makes a named row with ids of its own, focuses it and fires once', async () => {
  await place();
  part('add').click();
  part('add').click();
  expect(names()).to.deep.equal([0, 1, 2, 3, 4].map((i) => `items[${i}][name]`));
  const ids = rows().map((each) => each.querySelector('input').id);
  expect(new Set(ids).size, ids.join()).to.equal(5);
  expect(ids.some((id) => id.includes('{')), ids.join()).to.equal(false);
  expect(document.activeElement === rows()[4], `${ON}: focus`).to.equal(true);
  expect(changes).to.deep.equal([['add', 3], ['add', 4]]);
  expect(rows()[4].querySelector('[data-vera-part="number"]').textContent).to.equal('5');
  expect(sizes(), 'each row keeps its own radio').to.deep.equal(['l', 'l', 'l', 'l', 'l']);
});

it('a copy comes after its row with its values, its own ids and names, the radios of every row kept, and a hidden field left as the template has it', async () => {
  await place('max="4"');
  /** A copy button and a record's hidden id, in each row and in the template. */
  [...rows(), host.querySelector('template').content.firstElementChild].forEach((each, i) => {
    each.querySelector('fieldset').insertAdjacentHTML('beforeend', `<input type="hidden" name="items[${i}][id]" value="${i < 3 ? `rec-${i}` : ''}"><button name="do" value="copy:${i}" data-vera-part="copy">C</button>`);
  });
  await until(() => part('copy', 2).type === 'button', 'the copy buttons to be served', 4000);
  let from = null;
  host.addEventListener('repeaterchange', (event) => (from = event.detail.from));
  rows()[0].querySelector('input').value = 'typed';
  rows()[0].querySelector('[value="s"]').checked = true;
  expect(sizes(), 'CONTROL').to.deep.equal(['s', 'l', 'l']);
  const source = rows()[0];
  part('copy', 0).click();
  expect(values()).to.deep.equal(['typed', 'typed', 'b', 'c']);
  expect(sizes(), 'the copy has its row\'s radio, and no other row lost its own').to.deep.equal(['s', 's', 'l', 'l']);
  expect(names()).to.deep.equal([0, 1, 2, 3].map((i) => `items[${i}][name]`));
  expect(rows().map((each) => each.querySelector('[type="hidden"]').value), 'a record\'s id is not copied').to.deep.equal(['rec-0', '', 'rec-1', 'rec-2']);
  const ids = rows().map((each) => each.querySelector('input').id);
  expect(new Set(ids).size, ids.join()).to.equal(4);
  expect(document.activeElement === rows()[1], `${ON}: focus`).to.equal(true);
  expect(changes).to.deep.equal([['copy', 1]]);
  expect(from === source, 'from is the row copied').to.equal(true);
  expect(rows()[1].querySelector('[data-vera-part="number"]').textContent).to.equal('2');
  expect(part('copy', 0).getAttribute('aria-disabled'), 'at max a copy is off').to.equal('true');
});

it('a move keeps the typed value and both rows\' radios, counts the names, and keeps focus on the button', async () => {
  await place();
  rows()[0].querySelector('input').value = 'typed';
  rows()[0].querySelector('[value="s"]').checked = true;
  expect(sizes(), 'CONTROL').to.deep.equal(['s', 'l', 'l']);
  const button = part('later', 0);
  button.focus();
  button.click();
  expect(values()).to.deep.equal(['b', 'typed', 'c']);
  expect(names()).to.deep.equal(['items[0][name]', 'items[1][name]', 'items[2][name]']);
  expect(sizes()).to.deep.equal(['l', 's', 'l']);
  expect(document.activeElement === button, `${ON}: focus`).to.equal(true);
  expect(changes).to.deep.equal([['move', 1]]);
  await until(() => said().includes('Row 2 of 3.'), 'it to be said', 4000);
  expect([part('earlier', 0), part('later', 2)].map((each) => each.getAttribute('aria-disabled'))).to.deep.equal(['true', 'true']);
});

it('a removal focuses the row before and can be undone, with what was typed', async () => {
  await place();
  rows()[1].querySelector('input').value = 'typed';
  expect(part('undo').hidden, 'CONTROL').to.equal(true);
  part('remove', 1).click();
  expect(values()).to.deep.equal(['a', 'c']);
  expect(names()).to.deep.equal(['items[0][name]', 'items[1][name]']);
  expect(document.activeElement === rows()[0], `${ON}: focus`).to.equal(true);
  expect(part('undo').hidden).to.equal(false);
  part('undo').click();
  expect(values()).to.deep.equal(['a', 'typed', 'c']);
  expect(names()).to.deep.equal(['items[0][name]', 'items[1][name]', 'items[2][name]']);
  expect(part('undo').hidden).to.equal(true);
  expect(changes).to.deep.equal([['remove', 1], ['undo', 1]]);
  expect(sizes(), 'every row has its own radio still').to.deep.equal(['l', 'l', 'l']);
  expect(rows().map((each) => each.querySelector('[data-vera-part="remove"]').value)).to.deep.equal(['remove:0', 'remove:1', 'remove:2']);
});

it('a change of the rows by the page, or a form reset, ends the undo (CONTROL: it is offered before)', async () => {
  for (const act of [() => host.querySelector('ol').append(rows()[0]), () => form.reset()]) {
    await place();
    part('remove', 1).click();
    expect(part('undo').hidden, 'CONTROL').to.equal(false);
    act();
    await until(() => part('undo').hidden, 'it to go', 4000);
  }
});

it('min and max: the button is aria-disabled and does nothing, and the page can refuse a change', async () => {
  await place('min="1" max="2"', 2);
  part('add').click();
  expect([rows().length, part('add').getAttribute('aria-disabled')]).to.deep.equal([2, 'true']);
  part('remove', 1).click();
  expect([rows().length, part('add').hasAttribute('aria-disabled')], 'CONTROL').to.deep.equal([1, false]);
  part('remove', 0).click();
  expect(rows().length).to.equal(1);
  host.addEventListener('beforerepeaterchange', (event) => event.preventDefault(), { once: true });
  part('add').click();
  expect(rows().length, 'refused').to.equal(1);
});

it('Enter in a field sends the form by its own button, not by one of ours', async () => {
  await place();
  const by = [];
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    by.push(event.submitter?.id);
  });
  rows()[0].querySelector('input').focus();
  await sendKeys({ press: 'Enter' });
  await until(() => by.length === 1, 'the submit', 4000);
  expect(by).to.deep.equal(['send']);
  expect(rows().length).to.equal(3);
});

it('a move by somebody else is counted too, and a nested one follows its row', async () => {
  box.innerHTML = `<form><vera-repeater name="items"><ol id="outer"><li><input name="items[0][name]"></li>
    <li><vera-repeater name="items[1][options]"><ul><li><input id="deep" name="items[1][options][0][label]"><button data-vera-part="remove">r</button></li></ul></vera-repeater></li></ol></vera-repeater></form>`;
  host = box.querySelector('vera-repeater');
  await until(() => box.querySelector('[data-vera-part="remove"]').type === 'button', 'the nested one to be served', 4000);
  const outer = box.querySelector('#outer');
  outer.append(outer.firstElementChild);
  await until(() => outer.querySelector('#deep').name === 'items[0][options][0][label]', 'the deep name', 4000);
  expect(outer.lastElementChild.firstElementChild.name).to.equal('items[1][name]');
  box.querySelector('[data-vera-part="remove"]').click();
  expect([outer.children.length, outer.querySelector('#deep')], 'only the nested row is removed').to.deep.equal([2, null]);
});

it('names="keep" and flat names stay as they are', async () => {
  await place('names="keep"');
  part('later', 0).click();
  expect(names()).to.deep.equal(['items[1][name]', 'items[0][name]', 'items[2][name]']);
});

it('taken out, what the page changed meanwhile on a button stays the page\'s (CONTROL: an untouched one is given back)', async () => {
  await place();
  const [mine, theirs] = [part('remove', 0), part('remove', 1)];
  theirs.type = 'reset';
  theirs.setAttribute('aria-disabled', 'false');
  part('add').hidden = true;
  host.remove();
  await until(() => !mine.hasAttribute('type'), 'the untouched one to be given back', 4000);
  expect([theirs.type, theirs.getAttribute('aria-disabled'), part('add').hidden]).to.deep.equal(['reset', 'false', true]);
});

it('taken out, the buttons are submit buttons again', async () => {
  await place('min="3"');
  expect(part('remove', 0).getAttribute('aria-disabled'), 'CONTROL').to.equal('true');
  host.remove();
  await until(() => part('add').type === 'submit', 'them to be given back', 4000);
  expect([part('remove', 0).hasAttribute('type'), part('remove', 0).hasAttribute('aria-disabled'), part('undo').hidden]).to.deep.equal([false, false, true]);
});

it('add() by a script fires and leaves focus alone, and focus-on="field" focuses the new row\'s field', async () => {
  await place('focus-on="field"');
  document.querySelector('#send').focus();
  const added = host.add();
  expect([added === rows()[3], changes]).to.deep.equal([true, [['add', 3]]]);
  expect(document.activeElement.id, `${ON}: focus`).to.equal('send');
  part('add').click();
  expect(document.activeElement === rows()[4].querySelector('input'), `${ON}: the field`).to.equal(true);
});

it('a reset that is canceled leaves the undo (CONTROL: one that is not ends it)', async () => {
  await place();
  part('remove', 1).click();
  addEventListener('reset', (event) => event.preventDefault(), { once: true });
  form.reset();
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(part('undo').hidden).to.equal(false);
  form.reset();
  await until(() => part('undo').hidden, 'CONTROL', 4000);
});

it('development warns of a checkbox without an index beside other fields, and not of one with it', async () => {
  const { warn } = console;
  const heard = [];
  console.warn = (...args) => heard.push(String(args[0]));
  try {
    box.innerHTML = `<vera-repeater><ul><li><input name="items[0][what]"><input type="checkbox" name="items[0][gift]"></li></ul></vera-repeater>`;
    box.append(document.createRange().createContextualFragment(`<vera-repeater><ul><li><input name="what[]"><input type="checkbox" name="gift[]"></li></ul></vera-repeater>`));
    await until(() => heard.some((line) => line.includes('repeater-flat-box')), 'the warning', 3000);
    expect(heard.filter((line) => line.includes('repeater-flat-box')).length, 'CONTROL: not for the first').to.equal(1);
  } finally {
    console.warn = warn;
  }
});

it('a name given as a property counts what the form sends, a repeater in a row too', async () => {
  const inner = '<ol><li><input name="items[0][tags][5][t]" value="x"></li><li><input name="items[0][tags][5][t]" value="y"></li></ol>';
  host = document.createElement('vera-repeater');
  host.name = 'items';
  host.innerHTML = '<ol><li><input name="items[5][n]" value="a"></li><li><input name="items[5][n]" value="b"></li></ol>';
  const nested = document.createElement('vera-repeater');
  nested.name = 'items[0][tags]';
  nested.innerHTML = inner;
  rows()[1].append(nested);
  form = box.appendChild(document.createElement('form'));
  form.append(host);
  const sent = () => JSON.stringify([...new FormData(form)]);
  const want = JSON.stringify([['items[0][n]', 'a'], ['items[1][n]', 'b'], ['items[1][tags][0][t]', 'x'], ['items[1][tags][1][t]', 'y']]);
  await until(() => sent() === want, () => `${ON}: the names counted: ${sent()}`, 4000);
  expect(nested.name, `${ON}: the nested one is named for its row`).to.equal('items[1][tags]');
});
