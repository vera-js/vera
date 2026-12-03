/**
 * **<vera-listbox> in the three engines: what jsdom cannot answer.** What the form sends and whether it is blocked, where
 * focus goes then, a disabled fieldset, a press on a label, a `<vera-field>` around it, the look following `:checked`, and
 * axe-core over the rendered list (its control: a control left in sight inside an option is reported). Names and
 * descriptions are read as references, never from an accessibility tree; `labeled.test.js` says why.
 */
import { expect } from '@esm-bundle/chai';
import { resetMouse, sendKeys, sendMouse } from '@web/test-runner-commands';
import { wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/field/dist/development/vera-field.js';
import '../../packages/components/listbox/dist/development/vera-listbox.js';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

await new Promise((resolve, reject) => {
  const script = document.createElement('script');
  script.src = '/node_modules/axe-core/axe.min.js';
  script.onload = resolve;
  script.onerror = reject;
  document.head.appendChild(script);
});

let fixture;
/** A frame, then a task: past the render, the observer and the task the element reads a reset in. */
const settle = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const mount = async (markup) => {
  fixture = document.createElement('div');
  fixture.innerHTML = markup;
  document.body.append(fixture);
  await settle();
  await settle();
  return fixture.querySelector('vera-listbox');
};
afterEach(async () => {
  await resetMouse();
  fixture?.remove();
});
/** A real press, at a point of the element's box. */
const pressAt = async (element, x) => {
  const box = element.getBoundingClientRect();
  await sendMouse({ type: 'click', position: [Math.round(box.left + x), Math.round(box.top + box.height / 2)] });
};
const $ = (selector) => fixture.querySelector(selector);
const $$ = (selector) => [...fixture.querySelectorAll(selector)];
const option = (type) => (value, control = '') => `<li><label><input type="${type}" name="n" value="${value}" ${control}> ${value}</label></li>`;
const box = option('checkbox');
const radio = option('radio');
const list = (rows, host = '') => `<vera-listbox aria-label="L" ${host}><ul>${rows}</ul></vera-listbox>`;
const sent = () => new FormData($('form')).getAll('n');
const told = () => $$('[role="option"]').map((row) => row.getAttribute('aria-selected'));
const press = (key, more = {}) => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more }));
const violations = async () => (await globalThis.axe.run(fixture, { resultTypes: ['violations'] })).violations.map((found) => found.id);
const ids = (element, name) => (element.getAttribute(name) ?? '').split(' ').filter((id) => id !== '').map((id) => document.getElementById(id)?.textContent);

describe('vera-listbox', () => {
  it('submits what the checkboxes submit, in their order and once, follows a reset, and sends nothing in a disabled fieldset', async () => {
    const host = await mount(`<form><fieldset>${list(box('a', 'checked') + box('b') + box('c', 'checked'), 'name="n"')}</fieldset></form>`);
    expect(getComputedStyle($('input')).display, `${ON}: CONTROL, the controls are hidden`).to.equal('none');
    expect(sent(), ON).to.deep.equal(['a', 'c']);
    $$('label')[1].click();
    expect(sent(), ON).to.deep.equal(['a', 'b', 'c']);
    $('form').reset();
    await settle();
    expect(sent(), ON).to.deep.equal(['a', 'c']);
    expect(told(), ON).to.deep.equal(['true', 'false', 'true']);
    $('fieldset').disabled = true;
    await settle();
    expect(sent(), ON).to.deep.equal([]);
    expect(host.matches(':disabled'), ON).to.equal(true);
    expect('isDisabled' in host, `${ON}: no writable state of its own`).to.equal(false);
    expect($$('li[tabindex="0"]').length, ON).to.equal(0);
    expect($('ul').getAttribute('aria-disabled'), ON).to.equal('true');
    expect($('li').getAttribute('aria-disabled'), ON).to.equal('true');
    $('fieldset').disabled = false;
    await settle();
    expect(sent(), `${ON}: CONTROL`).to.deep.equal(['a', 'c']);
    expect($$('li[tabindex="0"]').length, ON).to.equal(1);
    expect($('li').hasAttribute('aria-disabled'), ON).to.equal(false);
  });

  it('a press on a label is one change, and Space is click, input, change', async () => {
    const host = await mount(list(box('a') + box('b')));
    const log = [];
    for (const type of ['input', 'change']) host.addEventListener(type, (event) => log.push(`${type} ${event.target.value}`));
    $('label').click();
    expect(log, ON).to.deep.equal(['input a', 'change a']);
    expect(told(), ON).to.deep.equal(['true', 'false']);
    log.length = 0;
    expect(document.activeElement === $('li'), `${ON}: CONTROL, the press focused its row`).to.equal(true);
    press('ArrowDown');
    press(' ');
    expect(log, ON).to.deep.equal(['input b', 'change b']);
    /** With Shift held the engines' own labels disagree. */
    log.length = 0;
    $('label').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, shiftKey: true, detail: 1 }));
    expect(told(), ON).to.deep.equal(['true', 'true']);
    expect(log, ON).to.deep.equal([]);
  });

  it('a real press on the label, on the row\'s padding and with Shift is one change for each row it makes', async () => {
    const host = await mount(list(box('a') + box('b') + box('c') + box('d')));
    const log = [];
    for (const type of ['input', 'change']) host.addEventListener(type, (event) => log.push(`${type} ${event.target.value}`));
    const text = $('label').getBoundingClientRect().left - $('li').getBoundingClientRect().left;
    expect(text > 8, `${ON}: CONTROL, there is padding beside the label`).to.equal(true);
    await pressAt($('li'), text + 6);
    expect(log, `${ON}: the label`).to.deep.equal(['input a', 'change a']);
    log.length = 0;
    await pressAt($$('li')[1], 3);
    expect(log, `${ON}: the padding`).to.deep.equal(['input b', 'change b']);
    log.length = 0;
    await sendKeys({ down: 'Shift' });
    try {
      await pressAt($$('li')[3], text + 6);
    } finally {
      await sendKeys({ up: 'Shift' });
    }
    expect(log, `${ON}: Shift`).to.deep.equal(['input c', 'change c', 'input d', 'change d']);
    expect(told(), ON).to.deep.equal(['true', 'true', 'true', 'true']);
  });

  it('real Shift+Tab from an option that is not chosen leaves the list, and Tab comes back on the chosen one', async () => {
    await mount(`<button id="before">before</button>${list(box('a') + box('b', 'checked') + box('c'))}<button id="after">after</button>`);
    $$('li')[2].focus();
    expect(document.activeElement === $$('li')[2], `${ON}: CONTROL`).to.equal(true);
    await sendKeys({ press: 'Shift+Tab' });
    expect(document.activeElement === $('#before'), `${ON}: before the list`).to.equal(true);
    await sendKeys({ press: 'Tab' });
    expect(document.activeElement === $$('li')[1], `${ON}: the chosen one`).to.equal(true);
    await sendKeys({ press: 'Tab' });
    expect(document.activeElement === $('#after'), `${ON}: past it in one`).to.equal(true);
  });

  it('a rule of the page that displays every input does not bring the controls back', async () => {
    await mount(`<style>input{display:block}</style><input id="plain">${list(box('a'))}`);
    expect(getComputedStyle($('#plain')).display, `${ON}: CONTROL`).to.equal('block');
    expect(getComputedStyle($('li input')).display, ON).to.equal('none');
  });

  it('required blocks the submit with a message of the browser\'s, and focus goes to the option', async () => {
    const host = await mount(`<form>${list(radio('a', 'required') + radio('b'))}<button>Send</button></form>`);
    const plain = document.createElement('input');
    Object.assign(plain, { type: 'radio', name: 'q', required: true });
    expect(plain.validationMessage.length > 0, `${ON}: CONTROL, the browser has words`).to.equal(true);
    let submits = 0;
    $('form').addEventListener('submit', (event) => {
      event.preventDefault();
      submits++;
    });
    expect(host.validity.valueMissing, ON).to.equal(true);
    expect(host.validationMessage, ON).to.equal(plain.validationMessage);
    $('form').requestSubmit();
    await settle();
    expect(submits, ON).to.equal(0);
    expect(document.activeElement === $('li'), ON).to.equal(true);
    press('ArrowDown');
    expect(host.validity.valid, ON).to.equal(true);
    $('form').requestSubmit();
    expect(submits, `${ON}: CONTROL`).to.equal(1);
    expect(sent(), ON).to.deep.equal(['b']);
  });

  it('in a disabled fieldset required asks nothing', async () => {
    const host = await mount(`<form><fieldset disabled>${list(radio('a', 'required'))}</fieldset></form>`);
    expect(host.willValidate, ON).to.equal(false);
    expect($('form').checkValidity(), ON).to.equal(true);
    $('fieldset').disabled = false;
    await settle();
    expect($('form').checkValidity(), `${ON}: CONTROL`).to.equal(false);
  });

  it('a label names the list, and a press on it focuses the tab stop', async () => {
    await mount('<label for="lb">People</label><vera-listbox id="lb"><ul>' + box('a') + box('b', 'checked') + '</ul></vera-listbox>');
    expect(ids($('ul'), 'aria-labelledby'), ON).to.deep.equal(['People']);
    $('label[for="lb"]').click();
    expect(document.activeElement === $$('li')[1], ON).to.equal(true);
  });

  it('in a vera-field its label, hint and error are the list\'s, and the error goes at the choice', async () => {
    const host = await mount(
      '<form><vera-field><label>People</label><vera-listbox data-vera-part="control" required required-message="Choose one"><ul>' +
        box('a') + box('b') +
        '</ul></vera-listbox><p data-vera-part="hint">Any of them</p><p data-vera-part="error"></p></vera-field><button>Send</button></form>',
    );
    $('form').addEventListener('submit', (event) => event.preventDefault());
    expect(ids($('ul'), 'aria-labelledby'), ON).to.deep.equal(['People']);
    expect(ids($('ul'), 'aria-describedby'), ON).to.deep.equal(['Any of them']);
    $('button').click();
    await settle();
    expect($('[data-vera-part="error"]').textContent, ON).to.equal('Choose one');
    expect($('ul').getAttribute('aria-invalid'), ON).to.equal('true');
    expect(ids($('ul'), 'aria-describedby').includes('Choose one'), ON).to.equal(true);
    expect(document.activeElement === $('li'), ON).to.equal(true);
    press(' ');
    await settle();
    expect(host.validity.valid, `${ON}: CONTROL`).to.equal(true);
    expect($('[data-vera-part="error"]').hidden, ON).to.equal(true);
    expect($('ul').hasAttribute('aria-invalid'), ON).to.equal(false);
  });

  it('one that had focus and is removed hands it on', async () => {
    await mount(list(box('a') + box('b') + box('c')));
    $$('li')[1].focus();
    expect(document.activeElement === $$('li')[1], `${ON}: CONTROL`).to.equal(true);
    const next = $$('li')[2];
    $$('li')[1].remove();
    await settle();
    expect(document.activeElement === next, ON).to.equal(true);
  });

  it('the first enabled option is scrolled into view when focus comes in', async () => {
    await mount(list(Array.from({ length: 60 }, (_, i) => box(`r${i}`, i < 50 ? 'disabled' : '')).join(''), 'required'));
    const ul = $('ul');
    expect(ul.scrollHeight > ul.clientHeight, `${ON}: CONTROL, it overflows`).to.equal(true);
    const stop = $('li[tabindex="0"]');
    expect(stop === $$('li')[50], ON).to.equal(true);
    $('vera-listbox').focus();
    expect(document.activeElement === stop, ON).to.equal(true);
    const seen = () => {
      const inner = stop.getBoundingClientRect();
      const outer = ul.getBoundingClientRect();
      return inner.top >= outer.top - 1 && inner.bottom <= outer.bottom + 1;
    };
    /** WebKit 27 scrolls after the call, not in it. */
    await until(seen, `${ON}: the stop is in view`, 2000);
  });

  it('the look follows a script\'s write to checked at once, tells chosen by a mark, and can be dropped', async () => {
    const host = await mount(list(box('a') + box('b') + box('c', 'disabled')));
    const mark = (index) => getComputedStyle($$('li')[index], '::before').content;
    expect(mark(0), `${ON}: CONTROL`).to.equal('none');
    $('input').checked = true;
    expect(mark(0), ON).to.equal('""');
    expect(told()[0], `${ON}: and aria-selected waits, as the README says`).to.equal('false');
    expect(getComputedStyle($$('li')[2]).opacity, ON).to.equal('0.5');
    expect(getComputedStyle($$('li')[1]).opacity, `${ON}: CONTROL`).to.equal('1');
    for (const row of $$('li')) expect(row.getBoundingClientRect().height >= 23.99, ON).to.equal(true);
    $('li').hidden = true;
    expect(getComputedStyle($('li')).display, `${ON}: hidden wins over the look`).to.equal('none');
    host.setAttribute('data-vera-look', 'none');
    expect(getComputedStyle($$('li')[2]).opacity, ON).to.equal('1');
    expect(getComputedStyle($('input')).display, `${ON}: the controls stay hidden`).to.equal('none');
  });

  it('axe finds nothing in a list with groups, separators and descriptions; a control left in sight is found', async () => {
    await mount(
      `<vera-listbox aria-label="L"><ul>${box('a', 'checked')}<li role="separator"></li><li><strong>G</strong><ul>` +
        '<li><label><input type="checkbox" name="n" value="b"> b <small data-vera-part="description">d</small></label></li></ul></li></ul></vera-listbox>',
    );
    expect($$('[role="option"]').length, `${ON}: CONTROL`).to.equal(2);
    expect(await violations(), ON).to.deep.equal([]);
    $('li').insertAdjacentHTML('beforeend', '<button type="button">x</button>');
    await settle();
    expect((await violations()).includes('nested-interactive'), `${ON}: CONTROL`).to.equal(true);
  });

  it('layout="grid": four arrows move among options in lines, a narrower list wraps anew, and Shift chooses on; without it Left does nothing (CONTROL)', async () => {
    const seven = Array.from({ length: 7 }, (_, i) => `<li>${i}</li>`).join('');
    await mount(`<vera-listbox aria-label="Pictures" selection="multiple" layout="grid"><ul style="grid-template-columns:repeat(3,100px);inline-size:340px">${seven}</ul></vera-listbox>`);
    const rows = [...$$('li')];
    const at = () => rows.indexOf(document.activeElement);
    expect(rows[3].getBoundingClientRect().top >= rows[0].getBoundingClientRect().bottom, `${ON}: CONTROL, lines`).to.equal(true);
    rows[0].focus();
    const read = [];
    for (const press of ['ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowUp']) {
      await sendKeys({ press });
      read.push(at());
    }
    expect(read, ON).to.deep.equal([1, 4, 6, 3, 2, 2]);
    $('ul').style.gridTemplateColumns = 'repeat(2,100px)';
    await sendKeys({ press: 'ArrowDown' });
    expect(at(), `${ON}: wrapped anew`).to.equal(4);
    await sendKeys({ press: 'Shift+ArrowDown' });
    expect(rows.filter((row) => row.getAttribute('aria-selected') === 'true').map((row) => row.textContent), ON).to.deep.equal(['4', '5', '6']);
    $('vera-listbox').removeAttribute('layout');
    await settle();
    expect(at(), `${ON}: focus stays`).to.equal(6);
    expect(rows.filter((row) => row.tabIndex === 0).map((row) => row.textContent), ON).to.deep.equal(['6']);
    await sendKeys({ press: 'ArrowLeft' });
    expect(at(), `${ON}: CONTROL`).to.equal(6);
  });

  it('layout="grid": by the look alone a group is a line of its own and its options stand beside each other; without it all are below each other (CONTROL)', async () => {
    const group = (name) => `<li><span>${name}</span><ul><li>${name}1</li><li>${name}2</li></ul></li>`;
    await mount(`<vera-listbox aria-label="Pictures" layout="grid" style="inline-size:500px"><ul>${group('a')}${group('b')}</ul></vera-listbox>`);
    const tops = () => [...$$('[role="option"]')].map((option) => Math.round(option.getBoundingClientRect().top));
    const [a1, a2, b1, b2] = tops();
    expect([tops().length, a1 === a2, b1 === b2, b1 > a1], ON).to.deep.equal([4, true, true, true]);
    $('vera-listbox').removeAttribute('layout');
    await settle();
    expect(new Set(tops()).size, `${ON}: CONTROL`).to.equal(4);
  });
});
