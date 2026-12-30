/**
 * **`focusHandoff` under real keys and presses**: only an engine drops the focus of a row that leaves, or of a button that is disabled while the page waits, and only an
 * engine repeats a held key into whatever has the focus next. What no engine may do is take the focus from where a person put it.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { ENGINE, ON } from './engine.js';
import { until } from './until.js';
import { focusHandoff } from '../../packages/hooks/dist/development/vera-hooks-focus-handoff.js';

const rowOf = (name, id = '') => `<li ${id && `id="${id}"`}><b>${name}</b> <button data-do="open">Open ${name}</button> <button data-do="approve">Approve ${name}</button></li>`;

let box;
let handoff;
let left;
/** Rows a to e; Approve takes its row out by `leave`. */
const place = ({ names = 'abcde', leave = (row) => row.remove(), ...options } = {}) => {
  box.innerHTML = `<h2 tabindex="-1">To do</h2><ul>${[...names].map((name) => rowOf(name)).join('')}</ul><p id="nothing" style="height:40px">nothing</p><button id="other">other</button>`;
  const list = box.querySelector('ul');
  left = [];
  handoff = focusHandoff(list, { items: () => list.querySelectorAll('li:not([data-leaving])'), onLeave: (count, gone) => left.push([count, gone.map((row) => row.querySelector('b').textContent).join('')]), ...options });
  list.addEventListener('click', ({ target }) => target.dataset.do === 'approve' && leave(target.closest('li'), target));
  return list;
};
const button = (name, what = 'Approve') => [...box.querySelectorAll('button')].find((each) => each.textContent === `${what} ${name}`);
const row = (name) => button(name).closest('li');
const focused = () => (document.activeElement === document.body ? 'none' : document.activeElement.textContent);
/** The hook answers in the turn's own observer, and an engine drops a disabled button's focus by the next frame. */
const settle = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
const press = async (node) => {
  const { left: x, top, width, height } = node.getBoundingClientRect();
  await sendMouse({ type: 'click', position: [Math.round(x + width / 2), Math.round(top + height / 2)] });
};

beforeEach(() => (box = document.body.appendChild(document.createElement('div'))));
afterEach(async () => {
  await sendKeys({ up: 'Enter' });
  handoff?.release();
  box.remove();
});

describe('focusHandoff', () => {
  it('Enter on a row that leaves goes on to the same button of the next, of the last at the end, and to the page\'s place when none is left', async () => {
    place({ names: 'abc', empty: () => box.querySelector('h2') });
    button('b').focus();
    const went = [];
    for (let i = 0; i < 3; i++) {
      await sendKeys({ press: 'Enter' });
      await settle();
      went.push(focused());
    }
    expect(went, ON).to.deep.equal(['Approve c', 'Approve a', 'To do']);
    expect(left, ON).to.deep.equal([[2, 'b'], [1, 'c'], [0, 'a']]);
  });

  it('CONTROL: without it the focus is nowhere', async () => {
    place();
    handoff.release();
    button('b').focus();
    await sendKeys({ press: 'Enter' });
    await settle();
    expect(focused(), ON).to.equal('none');
  });

  it('one press never acts on two rows: a held Enter does nothing to the next until it is let go', async () => {
    place();
    button('b').focus();
    for (let i = 0; i < 6; i++) await sendKeys({ down: 'Enter' });
    await settle();
    expect([left, focused()], ON).to.deep.equal([[[4, 'b']], 'Approve c']);
    await sendKeys({ up: 'Enter' });
    await sendKeys({ press: 'Enter' });
    await settle();
    expect([left.length, focused()], `${ON}: let go, the next press acts`).to.deep.equal([2, 'Approve d']);
  });

  it('CONTROL: a focus moved by hand has the held key press the next row', async () => {
    place({
      leave: (gone) => {
        const next = gone.nextElementSibling;
        gone.remove();
        next?.querySelector('[data-do="approve"]').focus();
      },
    });
    handoff.release();
    button('b').focus();
    for (let i = 0; i < 3; i++) await sendKeys({ down: 'Enter' });
    expect(box.querySelectorAll('li').length, ON).to.be.lessThan(4);
  });

  it('a held Space neither, where the row leaves at its keydown', async () => {
    for (const downs of [1, 3]) {
      const list = place();
      list.addEventListener('keydown', (event) => event.key === ' ' && !event.repeat && event.target.closest('li').remove());
      button('b').focus();
      for (let i = 0; i < downs; i++) await sendKeys({ down: 'Space' });
      await settle();
      await sendKeys({ up: 'Space' });
      await settle();
      expect([left, focused()], `${ON}: ${downs}`).to.deep.equal([[[4, 'b']], 'Approve c']);
      handoff.release();
    }
  });

  it('a row that leaves after a wait, its button disabled meanwhile, hands on; one that stays has its button\'s focus again', async () => {
    let go;
    place({
      leave: (which, at) => {
        at.disabled = true;
        go = (stays) => (stays ? (at.disabled = false) : which.remove());
      },
    });
    button('b').focus();
    await sendKeys({ press: 'Enter' });
    await settle();
    go(true);
    await settle();
    expect(focused(), `${ON}: refused`).to.equal('Approve b');
    await sendKeys({ press: 'Enter' });
    await settle();
    go(false);
    await settle();
    expect([focused(), left], ON).to.deep.equal(['Approve c', [[4, 'b']]]);
  });

  it('focus a person has taken elsewhere is never taken: another element, a press on nothing, also after the engine had dropped it', async () => {
    for (const [name, away] of [
      ['another element', () => press(box.querySelector('#other'))],
      ['Tab out', () => box.querySelector('#other').focus()],
      ['a press on nothing', () => press(box.querySelector('#nothing'))],
      ['an element that has it no more', () => (box.querySelector('#other').focus(), box.querySelector('#other').blur())],
    ])
      for (const waits of [false, true]) {
        place();
        button('b').focus();
        if (waits) button('b').disabled = true;
        await settle();
        await away();
        await settle();
        const was = focused();
        row('b').remove();
        await settle();
        expect([focused(), left], `${ON}: ${name}, ${waits ? 'dropped before' : 'not dropped'}`).to.deep.equal([was, [[4, 'b']]]);
        handoff.release();
      }
  });

  it('focus in a frame is elsewhere: it stays there', async () => {
    place();
    const frame = box.appendChild(document.createElement('iframe'));
    frame.contentDocument.body.innerHTML = '<input>';
    button('b').focus();
    frame.contentDocument.querySelector('input').focus();
    await settle();
    expect(document.activeElement === frame, `${ON}: CONTROL`).to.equal(true);
    row('b').remove();
    await settle();
    expect([document.activeElement === frame, left], ON).to.deep.equal([true, [[4, 'b']]]);
  });

  it('a press on a row\'s button that is not taken elsewhere still hands on, where the engine gives a pressed button the focus', async () => {
    place();
    /**
     * Where a press leaves the focus is the engine's, and the system's: WebKit on macOS and Windows gives a pressed button none, on Linux it does. The page's own button says which,
     * with the hook let go first: one that took the focus from that button would else be read as an engine that gives none.
     */
    handoff.release();
    await press(box.querySelector('#other'));
    await settle();
    const gives = document.activeElement === box.querySelector('#other');
    if (ENGINE?.name !== 'WebKit') expect(gives, `${ON}: CONTROL: a pressed button has the focus`).to.equal(true);
    place();
    await press(button('b'));
    await settle();
    expect([focused(), left], ON).to.deep.equal([gives ? 'Approve c' : 'none', [[4, 'b']]]);
  });

  it('several at once: the next that is still there, whichever left before or after it', async () => {
    for (const [gone, next] of [['ab', 'c'], ['bc', 'd'], ['abcd', 'e'], ['bcde', 'a']]) {
      place();
      button('b').focus();
      for (const name of gone) row(name).remove();
      await settle();
      expect([focused(), left], `${ON}: ${gone}`).to.deep.equal([`Approve ${next}`, [[5 - gone.length, gone]]]);
      handoff.release();
    }
  });

  it('drawn anew in one turn: the same rows keep the focus and nothing is said; new ones by their ids; without ids the one at its place, and nothing is said', async () => {
    const list = place();
    button('b').focus();
    list.replaceChildren(...list.children);
    await settle();
    expect([focused(), left], `${ON}: the same`).to.deep.equal(['Approve b', []]);
    list.innerHTML = [...'vwxyz'].map((name) => rowOf(name)).join('');
    await settle();
    expect([focused(), left], `${ON}: no ids`).to.deep.equal(['Approve w', []]);
    handoff.release();
    const again = place();
    const drawn = (names) => (again.innerHTML = [...names].map((name) => rowOf(name, `row-${name}`)).join(''));
    drawn('abcde');
    await settle();
    button('c').focus();
    drawn('xabcde');
    await settle();
    expect([focused(), left], `${ON}: by id`).to.deep.equal(['Approve c', []]);
    drawn('abe');
    await settle();
    expect([focused(), left], `${ON}: by id, gone`).to.deep.equal(['Approve e', [[3, 'xcd']]]);
  });

  it('rows that are forms with a field named id: drawn anew with one fewer, that one alone has left by their ids, and none is named without', async () => {
    const formOf = (name, id) => `<li><form ${id ? `id="form-${name}"` : ''}><input type="hidden" name="id" value="${name}"><b>${name}</b> <button type="button">Approve ${name}</button></form></li>`;
    for (const [hasIds, next, gone] of [[true, 'c', 'b'], [false, 'c', '']]) {
      const list = place({ items: () => box.querySelectorAll('form') });
      const drawn = (names) => (list.innerHTML = [...names].map((name) => formOf(name, hasIds)).join(''));
      drawn('abcde');
      await settle();
      button('b').focus();
      drawn('acde');
      await settle();
      expect([focused(), left], `${ON}: ${hasIds ? 'ids' : 'no ids'}`).to.deep.equal([`Approve ${next}`, [[4, gone]]]);
      handoff.release();
    }
  });

  it('a row added as one leaves: the old next row has the focus, and nothing is said of a list that is as long', async () => {
    const list = place();
    button('b').focus();
    row('b').insertAdjacentHTML('afterend', rowOf('new'));
    row('b').remove();
    await settle();
    expect([focused(), left], ON).to.deep.equal(['Approve c', []]);
    expect(list.children.length, ON).to.equal(5);
  });

  it('a row that leaves by an animation has gone when `items` leaves it out, and its end says nothing more', async () => {
    place({ leave: (which) => which.setAttribute('data-leaving', '') });
    button('b').focus();
    await sendKeys({ press: 'Enter' });
    await settle();
    expect([focused(), left], ON).to.deep.equal(['Approve c', [[4, 'b']]]);
    box.querySelector('[data-leaving]').remove();
    await settle();
    expect([focused(), left.length], ON).to.deep.equal(['Approve c', 1]);
  });

  it('a next row with no such button gives its first, and one that takes no focus is passed over', async () => {
    place();
    for (const each of row('c').querySelectorAll('button')) each.disabled = true;
    row('d').querySelector('[data-do="approve"]').remove();
    button('b').focus();
    row('b').remove();
    await until(() => focused() === 'Open d', () => `${ON}: ${focused()}`, 2000);
  });

  it('focus that went to a button beside the list, and was dropped there, stays nowhere: in the page and in a shadow root', async () => {
    for (const isShadow of [false, true]) {
      const inside = document.createElement('div');
      box.replaceChildren(inside);
      const root = isShadow ? inside.attachShadow({ mode: 'open' }) : inside;
      root.innerHTML = `<ul>${rowOf('a')}${rowOf('b')}</ul><button id="beside">beside</button>`;
      const list = root.querySelector('ul');
      handoff = focusHandoff(list, { items: () => list.children });
      list.querySelector('button').focus();
      const beside = root.querySelector('#beside');
      beside.focus();
      expect((isShadow ? root : document).activeElement === beside, `${ON}: CONTROL`).to.equal(true);
      beside.disabled = true;
      await settle();
      list.firstElementChild.remove();
      await settle();
      expect(document.activeElement.localName, `${ON}: ${isShadow ? 'a shadow root' : 'the page'}`).to.equal('body');
      handoff.release();
    }
  });

  it('in a shadow root', async () => {
    const root = box.attachShadow({ mode: 'open' });
    root.innerHTML = `<ul>${rowOf('a')}${rowOf('b')}</ul>`;
    const list = root.querySelector('ul');
    handoff = focusHandoff(list, { items: () => list.children });
    list.querySelector('button').focus();
    list.firstElementChild.remove();
    await settle();
    expect(root.activeElement?.textContent, ON).to.equal('Open b');
  });
});
