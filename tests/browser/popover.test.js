/**
 * **@vera-components/popover in the engines**: it opens beside its button, flips, fits the window, follows a transformed
 * ancestor, and leaves an unmarked popover to the page.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import '../../packages/components/popover/dist/development/vera-popover.js';
import { ON } from './engine.js';
import { until } from './until.js';
import { readCrossedPlaces } from './crossed-places.js';

const rect = (node) => node.getBoundingClientRect();
let box;
const place = (around = '', attributes = 'data-vera-popover aria-label="P"', inside = 'text') => {
  box = document.body.appendChild(document.createElement('div'));
  box.innerHTML = `<div style="position:absolute;left:120px;top:120px;${around}"><button id="b" popovertarget="p">Open</button><div id="p" popover ${attributes}>${inside}</div></div>`;
  return [box.querySelector('#b'), box.querySelector('#p')];
};
/** Opened by a real key, and its opacity settled: only the place is read. */
const open = async (button, popup) => {
  button.focus();
  await sendKeys({ press: 'Enter' });
  await until(() => popup.matches(':popover-open'), 'opened', 3000);
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
};
afterEach(() => box.remove());

it('opens under its button from the button\'s start; an unmarked one does not (CONTROL)', async () => {
  for (const marked of [true, false]) {
    const [button, popup] = place('', marked ? 'data-vera-popover aria-label="P"' : '');
    await open(button, popup);
    const under = Math.abs(rect(popup).top - rect(button).bottom - 4) < 1.5 && Math.abs(rect(popup).left - rect(button).left - 4) < 1.5;
    expect(under, `${ON}: ${marked ? 'marked' : 'CONTROL'} ${JSON.stringify(rect(popup))}`).to.equal(marked);
    box.remove();
  }
});

it('flips above when there is no room below', async () => {
  const [button, popup] = place('position:fixed;top:auto;bottom:4px', undefined, '<div style="block-size:100px">tall</div>');
  await open(button, popup);
  expect(rect(popup).bottom, `${ON}: above`).to.be.at.most(rect(button).top + 1);
});

it('content taller than the window scrolls inside it', async () => {
  const [button, popup] = place('', undefined, '<div style="block-size:5000px">tall</div>');
  await open(button, popup);
  expect(rect(popup).height, `${ON}: capped`).to.be.at.most(innerHeight);
  expect(popup.scrollHeight, `${ON}: CONTROL, it has more`).to.be.above(popup.clientHeight);
});

it('lands on its button inside a transformed ancestor', async () => {
  const [button, popup] = place('transform:translate(80px,40px)');
  await open(button, popup);
  expect(rect(popup).left, `${ON}: across`).to.be.closeTo(rect(button).left + 4, 2);
  expect(rect(popup).top, `${ON}: down`).to.be.closeTo(rect(button).bottom + 4, 2);
});

it('a press the page refuses leaves no stand-in shown, inside a transformed ancestor', async () => {
  for (const refused of [false, true]) {
    const [button, popup] = place('transform:translate(80px,40px)');
    if (refused) button.addEventListener('click', (event) => event.preventDefault());
    button.focus();
    await sendKeys({ press: 'Enter' });
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(popup.matches(':popover-open'), `${ON}: ${refused ? 'refused' : 'CONTROL'}`).to.equal(!refused);
    if (refused) expect(box.querySelectorAll('[data-vera-part="point"]:popover-open').length, `${ON}: none left`).to.equal(0);
    else expect(box.querySelectorAll('[data-vera-part="point"]:popover-open').length, `${ON}: CONTROL, one is there`).to.equal(1);
    box.remove();
  }
});

it('a press that does not open it leaves it where it is: Done inside it with the click refused, and a command of the page (CONTROL: it stands at its opener)', async () => {
  for (const second of ['<button id="again" popovertarget="p" popovertargetaction="hide">Done</button>', '<button id="again" commandfor="p" command="--reset">Reset</button>']) {
    const [button, popup] = place('', undefined, `<div style="block-size:60px">text</div>${second}`);
    await open(button, popup);
    const before = rect(popup);
    expect(before.top, `${ON}: CONTROL`).to.be.closeTo(rect(button).bottom + 4, 1.5);
    const again = box.querySelector('#again');
    again.addEventListener('click', (event) => event.preventDefault());
    again.focus();
    await sendKeys({ press: 'Enter' });
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    expect(popup.matches(':popover-open'), `${ON}: still open`).to.equal(true);
    expect([rect(popup).left, rect(popup).top], `${ON}: ${again.textContent}`).to.deep.equal([before.left, before.top]);
    box.remove();
  }
});

it("a press inside a button's own open shadow root is that button's, inside a transformed ancestor", async () => {
  const [button, popup] = place('transform:translate(80px,40px)');
  const icon = button.appendChild(document.createElement('span'));
  icon.attachShadow({ mode: 'open' }).innerHTML = '<b>icon</b>';
  icon.shadowRoot.querySelector('b').click();
  await until(() => popup.matches(':popover-open'), 'opened', 3000);
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  expect(box.querySelectorAll('[data-vera-part="point"]:popover-open').length, `${ON}: its stand-in`).to.equal(1);
  expect(rect(popup).left, `${ON}: across`).to.be.closeTo(rect(button).left + 4, 2);
});

it('a script opens it from a button inside a transformed ancestor, and nothing throws', async () => {
  const errors = [];
  const onError = (event) => errors.push(event.message);
  addEventListener('error', onError);
  const [button, popup] = place('transform:translate(80px,40px)');
  popup.showPopover({ source: button });
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  removeEventListener('error', onError);
  expect([popup.matches(':popover-open'), errors], ON).to.deep.equal([true, []]);
});

it('warns once when it opens with no name, and not with one (CONTROL)', async () => {
  const heard = [];
  const { warn } = console;
  console.warn = (...args) => heard.push(args.join(' '));
  try {
    const [named, first] = place();
    await open(named, first);
    expect(heard.length, `${ON}: CONTROL, named`).to.equal(0);
    box.remove();
    const [button, popup] = place('', 'data-vera-popover');
    await open(button, popup);
    popup.hidePopover();
    await open(button, popup);
    expect(heard.length, `${ON}: ${heard.join(' | ')}`).to.equal(1);
    expect(heard[0]).to.contain('[vera]').and.to.contain('popover-no-name');
  } finally {
    console.warn = warn;
  }
});

it('with two buttons it opens at the one that was used, whatever its id, and the page\'s own anchor names stay', async () => {
  for (const id of ['p', ':r1:', 'é.1']) {
    box = document.body.appendChild(document.createElement('div'));
    box.innerHTML = `<style>.own{anchor-name:--page}</style><div style="position:absolute;left:120px;top:120px"><button class="own" style="display:block" popovertarget="${id}">A</button><button style="display:block;margin:80px 0 0 80px;anchor-name:--mine" popovertarget="${id}">B</button><div id="${id}" popover data-vera-popover aria-label="P">text</div></div>`;
    const [a, b] = box.querySelectorAll('button');
    const popup = document.getElementById(id);
    for (const [button, what] of [[b, 'CONTROL: from B'], [a, 'from A after B'], [b, 'from B again']]) {
      await open(button, popup);
      expect(rect(popup).top, `${ON}: ${id}, ${what}, down`).to.be.closeTo(rect(button).bottom + 4, 1.5);
      expect(rect(popup).left, `${ON}: ${id}, ${what}, across`).to.be.closeTo(rect(button).left + 4, 1.5);
      const names = [a, b].map((node) => getComputedStyle(node).getPropertyValue('anchor-name').split(', '));
      expect(names.map(([first]) => first), `${ON}: ${id}, ${what}`).to.deep.equal(['--page', '--mine']);
      expect(names.map((each) => each.length), `${ON}: ${id}, ${what}, ours on the one used`).to.deep.equal(button === a ? [2, 1] : [1, 2]);
      popup.hidePopover();
      await until(() => !popup.matches(':popover-open'), 'closed', 3000);
    }
    box.remove();
  }
});

it('in a part that runs the other way than the page, on each side it can take: in the window, beside its button', async function () {
  this.timeout(30000);
  box = document.body.appendChild(document.createElement('div'));
  for (const placement of ['block-end', 'block-start', 'inline-start', 'inline-end'])
    await readCrossedPlaces(
      (part) => {
        part.innerHTML = `<button style="width:90px" popovertarget="p">Open</button><div id="p" popover data-vera-popover data-vera-look="none" data-vera-placement="${placement}" aria-label="P"><div style="width:150px;height:60px"></div></div>`;
        return { target: part.firstElementChild, popup: part.lastElementChild };
      },
      ({ target, popup }) => {
        target.click();
        return until(() => popup.matches(':popover-open'), 'opened', 3000);
      },
    );
});

/** Two marked popovers in a part that runs the other way than the page, each with its own button. */
const crossedPair = () => {
  box = document.body.appendChild(document.createElement('div'));
  box.innerHTML = '<div dir="rtl" style="position:absolute;left:200px;top:120px"><button popovertarget="pa">A</button><button popovertarget="pb">B</button><div id="pa" popover data-vera-popover aria-label="A">a</div><div id="pb" popover data-vera-popover aria-label="B">b</div></div>';
  const [a, b] = box.querySelectorAll('button');
  return [a, b, box.querySelector('#pa'), box.querySelector('#pb')];
};
const crossed = (popup) => popup.hasAttribute('data-vera-crossed');

it('one that runs the other way is checked however it opens: by a press, by a key, by a script with or without its button (CONTROL: a press)', async function () {
  if (!CSS.supports('position-area', 'end')) return this.skip();
  const ways = [
    ['CONTROL: a press', (button) => button.click()],
    ['a key', async (button) => { button.focus(); await sendKeys({ press: 'Enter' }); }],
    ['a script, with its button', (button, popup) => popup.showPopover({ source: button })],
    ['a script, with none', (button, popup) => popup.showPopover()],
  ];
  for (const [how, opens] of ways) {
    const [a, , popup] = crossedPair();
    await opens(a, popup);
    await until(() => popup.matches(':popover-open'), `${how}: opened`, 3000);
    expect(crossed(popup), `${ON}: ${how}, marked`).to.equal(true);
    box.remove();
  }
});

it('a press checks only the popover it opens: a script opening another, in the same task or a later one, has it checked', async function () {
  if (!CSS.supports('position-area', 'end')) return this.skip();
  for (const later of [false, true]) {
    const [a, , first, second] = crossedPair();
    a.click();
    expect(crossed(first), `${ON}: CONTROL, the pressed one marked`).to.equal(true);
    if (later) await new Promise((resolve) => setTimeout(resolve, 0));
    second.showPopover();
    await until(() => second.matches(':popover-open'), 'opened', 3000);
    expect(crossed(second), `${ON}: the scripted one, ${later ? 'a later task' : 'the same task'}, marked`).to.equal(true);
    box.remove();
  }
});

it('open from one button, a press on a second that only shows it leaves it at the first, which keeps its anchor name (CONTROL: opened from the first)', async () => {
  box = document.body.appendChild(document.createElement('div'));
  box.innerHTML = '<div style="position:absolute;left:120px;top:120px"><button style="display:block" popovertarget="p">A</button><button style="display:block;margin:80px 0 0 80px" popovertarget="p" popovertargetaction="show">B</button><div id="p" popover data-vera-popover aria-label="P">text</div></div>';
  const [a, b] = box.querySelectorAll('button');
  const popup = box.querySelector('#p');
  const named = (button) => getComputedStyle(button).getPropertyValue('anchor-name').includes('--vera-popover-p');
  const atA = () => Math.abs(rect(popup).top - rect(a).bottom - 4) < 1.5 && Math.abs(rect(popup).left - rect(a).left - 4) < 1.5;
  await open(a, popup);
  expect([atA(), named(a)], `${ON}: CONTROL, opened from A`).to.deep.equal([true, true]);
  b.click();
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  expect([popup.matches(':popover-open'), atA(), named(a), named(b)], `${ON}: after B, open / at A / A named / B named ${JSON.stringify(rect(popup))}`).to.deep.equal([true, true, true, false]);
});

it('one that runs the other way and fits on neither side of its button slides into the window (CONTROL: no room above or below)', async () => {
  box = document.body.appendChild(document.createElement('div'));
  const high = Math.round(innerHeight * 0.7);
  box.innerHTML = `<div dir="rtl" style="position:fixed;left:45%;top:50%"><button popovertarget="p">Open</button><div id="p" popover data-vera-popover data-vera-look="none" aria-label="P"><div style="width:100px;height:${high}px"></div></div></div>`;
  const [button, popup] = [box.querySelector('button'), box.querySelector('[popover]')];
  await open(button, popup);
  expect(popup.hasAttribute('data-vera-crossed'), `${ON}: CONTROL, marked`).to.equal(true);
  expect(Math.max(rect(button).top, innerHeight - rect(button).bottom), `${ON}: CONTROL, no room`).to.be.below(rect(popup).height);
  expect([rect(popup).top >= -0.5, rect(popup).bottom <= innerHeight + 0.5], `${ON}: ${rect(popup).top} to ${rect(popup).bottom} of ${innerHeight}`).to.deep.equal([true, true]);
});
