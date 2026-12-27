/**
 * **@vera-components/hover-card in the engines**: hover and keyboard focus open it, the pointer can cross into it, what is
 * started inside holds it open, Escape gives focus back without opening it again, and a touch opens nothing.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse, resetMouse } from '@web/test-runner-commands';
import '../../packages/components/hover-card/dist/development/vera-hover-card.js';
import { ON } from './engine.js';
import { heard, readTwice } from './late-runner.js';
import { until } from './until.js';
import { readCrossedPlaces } from './crossed-places.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const isOpen = (card) => card.matches(':popover-open');
let box;
const place = (inside = '<button id="in">in</button> some text to select') => {
  box = document.body.appendChild(document.createElement('div'));
  box.style.cssText = 'padding:60px;font:16px/1.25 sans-serif';
  box.innerHTML = `<button id="first">first</button> <a id="link" href="#x" data-vera-hover-card="card">link</a> <button id="last">last</button><div id="card" popover="manual" data-vera-hover-card>${inside}</div>`;
  return ['first', 'link', 'last', 'card', 'in'].map((id) => box.querySelector(`#${id}`));
};
const move = (node) => {
  const r = node.getBoundingClientRect();
  return sendMouse({ type: 'move', position: [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)] });
};
const away = () => sendMouse({ type: 'move', position: [2, 2] });
/** When the pointer came onto `node`: the mouse's own way there is no part of a delay. */
const entered = (node) => new Promise((resolve) => node.addEventListener('pointerover', () => resolve(performance.now()), { capture: true, once: true }));
/** Past the linger, and the look after it. */
const LINGERED = 900;

const takeAway = async () => {
  getSelection().removeAllRanges();
  box?.remove();
  await resetMouse();
  /** The next one must not open warm. */
  await wait(350);
};
const anew = async () => {
  await takeAway();
  await away();
};
beforeEach(away);
afterEach(takeAway);

it('hover opens it after the delay, the pointer can cross into it, and leaving both closes it', async () => {
  const [, link, , card] = place();
  const before = entered(link);
  await move(link);
  await until(() => isOpen(card), 'opened', 3000);
  /** A slow machine only makes this later. The engines round their clocks. */
  expect(performance.now() - (await before), `${ON}: not before the delay`).to.be.at.least(590);
  await move(card);
  await wait(LINGERED);
  expect(isOpen(card), `${ON}: the pointer is in the card`).to.equal(true);
  await away();
  await until(() => !isOpen(card), 'closed', 3000);
});

it('a pointer that only passes over opens nothing (CONTROL: one that stays does)', readTwice(async () => {
  const [, link, , card] = place();
  /** Later than the delay the card opens and closes again before it is looked at, and the row would pass with none passed over. */
  const inputs = heard('a pointer that passes over', 600, [[link, 'pointerover'], [link, 'pointerout']]);
  await move(link);
  await away();
  inputs.check(2);
  await wait(900);
  expect(isOpen(card), `${ON}: passed over`).to.equal(false);
  await move(link);
  await until(() => isOpen(card), 'CONTROL: stayed', 3000);
}, anew));

it('a touch opens nothing (CONTROL: the same event as a mouse does)', async () => {
  const [, link, , card] = place();
  const over = (pointerType) => link.dispatchEvent(new PointerEvent('pointerover', { pointerType, bubbles: true, composed: true }));
  over('touch');
  await wait(900);
  expect(isOpen(card), `${ON}: touch`).to.equal(false);
  over('mouse');
  await until(() => isOpen(card), 'CONTROL: mouse', 3000);
});

it('keyboard focus opens it; focus in the card keeps it; Escape closes it, returns focus, and it stays closed', async () => {
  const [first, link, , card, inside] = place();
  first.focus();
  link.focus();
  expect(link.matches(':focus-visible'), `${ON}: CONTROL`).to.equal(true);
  await until(() => isOpen(card), 'opened by focus', 3000);
  inside.focus();
  await wait(LINGERED);
  expect(isOpen(card), `${ON}: focus is in the card`).to.equal(true);
  await sendKeys({ press: 'Escape' });
  expect(isOpen(card), `${ON}: Escape`).to.equal(false);
  expect(document.activeElement === link, `${ON}: focus is back on the link`).to.equal(true);
  await wait(900);
  expect(isOpen(card), `${ON}: not opened again by that focus`).to.equal(false);
});

for (const by of ['pointer', 'keyboard focus'])
  it(`data-vera-delay on the card is its own wait, by ${by} (CONTROL: it opens once that is over)`, async () => {
    const [first, link, , card] = place();
    card.setAttribute('data-vera-delay', '1500');
    if (by === 'pointer') await move(link);
    else {
      first.focus();
      link.focus();
    }
    await wait(1000);
    expect(isOpen(card), `${ON}: past the usual wait`).to.equal(false);
    await until(() => isOpen(card), 'CONTROL', 3000);
  });

it('keyboard focus reaching another link closes the card the pointer holds open, not only after the next one opens (CONTROL: it was open)', async () => {
  const [, link, , card] = place();
  box.insertAdjacentHTML('beforeend', '<a id="other" href="#y" data-vera-hover-card="next">other</a><div id="next" popover="manual" data-vera-hover-card data-vera-delay="60000">next</div>');
  await move(link);
  await until(() => isOpen(card), 'CONTROL: opened', 3000);
  const other = box.querySelector('#other');
  other.focus();
  expect(other.matches(':focus-visible'), `${ON}: CONTROL`).to.equal(true);
  await until(() => !isOpen(card), 'closed', 3000);
  expect(isOpen(box.querySelector('#next')), `${ON}: the next one still waits`).to.equal(false);
});

it('focus leaving the link and the card closes it', async () => {
  const [first, link, last, card, inside] = place();
  first.focus();
  link.focus();
  await until(() => isOpen(card), 'opened', 3000);
  inside.focus();
  last.focus();
  await until(() => !isOpen(card), 'closed', 3000);
});

it('a text selection in the card holds it open until it is gone', async () => {
  const [, link, , card] = place();
  await move(link);
  await until(() => isOpen(card), 'opened', 3000);
  getSelection().selectAllChildren(card);
  await away();
  await wait(LINGERED);
  expect(isOpen(card), `${ON}: held`).to.equal(true);
  getSelection().removeAllRanges();
  await until(() => !isOpen(card), 'let go', 3000);
});

it('a popover opened by a button in the card, living outside it, holds it open', async () => {
  const [, link, , card] = place('<button id="in" popovertarget="menu">in</button>');
  const menu = Object.assign(document.createElement('div'), { id: 'menu', popover: 'manual', textContent: 'menu' });
  box.append(menu);
  await move(link);
  await until(() => isOpen(card), 'opened', 3000);
  menu.showPopover();
  await away();
  await wait(LINGERED);
  expect(isOpen(card), `${ON}: held`).to.equal(true);
  menu.hidePopover();
  await until(() => !isOpen(card), 'let go', 3000);
});

it('a modal opened from the card holds it open; one around the link does not', async () => {
  const [first, link, , card] = place();
  const modal = box.appendChild(document.createElement('dialog'));
  await move(link);
  await until(() => isOpen(card), 'opened', 3000);
  modal.showModal();
  await away();
  await wait(LINGERED);
  expect(isOpen(card), `${ON}: held`).to.equal(true);
  modal.close();
  await until(() => !isOpen(card), 'let go', 3000);
  /** The first button takes the focus `showModal()` gives: a link focused for the keyboard keeps its card by itself. */
  modal.append(first, link, card);
  modal.showModal();
  await wait(350);
  await move(link);
  await until(() => isOpen(card), 'opened in the modal', 3000);
  await away();
  await until(() => !isOpen(card), 'the modal around it does not hold it', 3000);
}).timeout(15000);

it('in a part that runs the other way than the page, on each side it can take: in the window, beside its link', async function () {
  this.timeout(40000);
  for (const placement of ['block-end', 'block-start', 'inline-start', 'inline-end'])
    await readCrossedPlaces(
      (part) => {
        part.innerHTML = `<a href="#x" data-vera-hover-card="crossed" style="display:inline-block;width:90px">link</a><div id="crossed" popover="manual" data-vera-hover-card data-vera-delay="0" data-vera-placement="${placement}"><div style="width:120px;height:40px"></div></div>`;
        return { target: part.firstElementChild, popup: part.lastElementChild };
      },
      async ({ target, popup }) => {
        await move(target);
        await until(() => isOpen(popup), 'opened', 3000);
      },
    );
});
