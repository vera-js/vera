/**
 * **@vera-components/popover in the engines**: it opens beside its button, flips, fits the window, follows a transformed
 * ancestor, and leaves an unmarked popover to the page.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import '../../packages/components/popover/dist/development/vera-popover.js';
import { ON } from './engine.js';
import { until as untilWithin } from './until.js';

const until = (test, what) => untilWithin(test, `${ON}: ${what}`, 3000);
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
  await until(() => popup.matches(':popover-open'), 'opened');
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
    expect(heard[0]).to.contain('[vera]');
  } finally {
    console.warn = warn;
  }
});
