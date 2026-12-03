/**
 * **The error summary in the engines: what jsdom cannot answer.** Real presses and keys on an invalid form, the engine's own
 * focus after a refusal, `<vera-field>` beside it, and fields that are not displayed.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/field/dist/development/vera-field.js';
import '../../packages/components/error-summary/dist/development/vera-error-summary.js';
import { ON } from './engine.js';
import { until } from './until.js';

wire([renderer]);

const here = location.href;
const { warn } = console;
const warned = [];
let holder;
let sent;
beforeEach(() => {
  sent = 0;
  warned.length = 0;
  console.warn = (...args) => warned.push(args.join(' '));
});
afterEach(() => {
  console.warn = warn;
  holder.remove();
  history.replaceState(null, '', here);
});
const place = async (inner, box = '<section data-vera-error-summary hidden tabindex="-1" aria-labelledby="problem"><h2 id="problem">There is a problem</h2><ul></ul></section>') => {
  holder = document.body.appendChild(document.createElement('div'));
  holder.innerHTML = `<form>${box}${inner}<button id="send">Send</button></form>`;
  holder.firstElementChild.addEventListener('submit', (event) => {
    event.preventDefault();
    sent++;
  });
  await flush();
  return holder.querySelector('[data-vera-error-summary]');
};
const press = async (element) => {
  /** The mouse presses the window: a button below the fold is brought into it first. */
  element.scrollIntoView({ block: 'nearest' });
  const r = element.getBoundingClientRect();
  await sendMouse({ type: 'click', position: [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)] });
};
const focused = (element, what) => until(() => document.activeElement === element, `${ON}: focus on ${what}`, 2000);
/** Two tasks past the last event: what a late focus would have moved, it has moved. */
const settled = () => new Promise((resolve) => setTimeout(() => setTimeout(resolve, 50), 0));
const FIELD = '<vera-field><label>Email</label><input id="email" type="email" required><small data-vera-part="error" data-when="valueMissing">Enter your email.</small></vera-field>';

it('a press on the submit button refuses, focuses the summary with a ring, and a link pressed by key focuses its field; fixed, the form is sent (CONTROL)', async () => {
  const box = await place('<label>Name <input id="name" required></label>');
  await press(holder.querySelector('#send'));
  await focused(box, 'the summary');
  await settled();
  expect(document.activeElement === box, `${ON}: and it stays`).to.equal(true);
  expect(getComputedStyle(box).outlineStyle, `${ON}: the ring`).to.equal('solid');
  expect(sent).to.equal(0);
  const link = box.querySelector('a');
  expect(link.getBoundingClientRect().height, `${ON}: the target`).to.be.at.least(24);
  link.focus();
  await sendKeys({ press: 'Enter' });
  await focused(holder.querySelector('#name'), 'the field');
  expect(location.href, `${ON}: the address is kept`).to.equal(here);
  await sendKeys({ type: 'Ada' });
  await press(holder.querySelector('#send'));
  await until(() => sent === 1, `${ON}: CONTROL, the form is sent`, 2000);
  expect(box.hidden).to.equal(true);
});

it('a formnovalidate button sends the form unchecked (CONTROL: the other button is refused)', async () => {
  const box = await place('<label>Name <input id="name" required></label><button id="draft" formnovalidate>Draft</button>');
  await press(holder.querySelector('#draft'));
  await until(() => sent === 1, `${ON}: the draft is sent`, 2000);
  expect(box.hidden, `${ON}: and nothing is listed`).to.equal(true);
  await press(holder.querySelector('#send'));
  await focused(box, 'the summary');
  expect(sent, `${ON}: CONTROL`).to.equal(1);
});

it('Enter in a field does the same', async () => {
  const box = await place('<label>Name <input id="name" required></label>');
  holder.querySelector('#name').focus();
  await sendKeys({ press: 'Enter' });
  await focused(box, 'the summary');
  expect(box.querySelectorAll('li').length).to.equal(1);
});

it('beside vera-field only the summary takes focus, by the pointer and by Enter', async () => {
  const box = await place(`${FIELD}<label>Name <input id="name"></label>`);
  const email = holder.querySelector('#email');
  let visits = 0;
  email.addEventListener('focus', () => visits++);
  await press(holder.querySelector('#send'));
  await focused(box, 'the summary');
  await settled();
  expect(visits, `${ON}: by the pointer`).to.equal(0);
  expect(box.querySelector('a').textContent).to.equal('Enter your email.');
  expect(holder.querySelector('small').hidden, `${ON}: CONTROL, the field shows its error`).to.equal(false);
  email.focus();
  expect(visits, `${ON}: CONTROL, a focus is counted`).to.equal(1);
  holder.querySelector('#name').focus();
  await sendKeys({ press: 'Enter' });
  await focused(box, 'the summary after Enter');
  await settled();
  expect(document.activeElement === box, `${ON}: and it stays`).to.equal(true);
  expect(visits, `${ON}: Enter never passes through the field`).to.equal(1);
});

it('a link brings the question into view, not its field alone: a label above, a legend over a radio; a label after it hides no field (CONTROL: they were out of view)', async () => {
  const gap = '<div style="height:3000px"></div>';
  const box = await place(
    `${gap}<label for="a" style="display:block;height:60px">Above</label><input id="a" required>${gap}<fieldset><legend>Pick one</legend><label><input type="radio" name="r" id="r" required> One</label></fieldset>${gap}<fieldset><legend>Terms</legend><label><input type="checkbox" id="c" required> I agree</label></fieldset>${gap}<input id="b" required><label for="b" style="display:block;margin-top:40px">Below</label>${gap}`,
  );
  await press(holder.querySelector('#send'));
  await focused(box, 'the summary');
  const inView = (element) => {
    const r = element.getBoundingClientRect();
    return r.top >= -1 && r.bottom <= innerHeight + 1;
  };
  for (const [id, question] of [['a', 'label[for="a"]'], ['r', 'legend'], ['c', 'fieldset:nth-of-type(2) legend'], ['b', '#b']]) {
    /** From below, so a browser that scrolls the field alone stops with the question above the edge. */
    scrollTo(0, document.documentElement.scrollHeight);
    expect(inView(holder.querySelector(question)), `${ON}: CONTROL, ${id} is out of view`).to.equal(false);
    box.querySelector(`a[href="#${id}"]`).click();
    expect(document.activeElement.id).to.equal(id);
    expect([inView(holder.querySelector(question)), inView(document.activeElement)], `${ON}: ${id}`).to.deep.equal([true, true]);
  }
  scrollTo(0, 0);
});

it('CONTROL: with no summary the same press leaves the field with focus', async () => {
  await place(FIELD, '');
  await press(holder.querySelector('#send'));
  await focused(holder.querySelector('#email'), 'the field');
});

it('a field that is not displayed is listed and development says why it is a dead end; in a closed details it is not warned about, and the link opens it', async () => {
  const box = await place('<details><summary>More</summary><input id="deep" required aria-label="Deep"></details><div style="display:none"><input id="gone" required aria-label="Gone"></div>');
  await press(holder.querySelector('#send'));
  await focused(box, 'the summary');
  expect([...box.querySelectorAll('a')].map((a) => a.getAttribute('href'))).to.deep.equal(['#deep', '#gone']);
  const said = warned.filter((line) => line.includes('error-summary-unreachable'));
  expect(said.length, `${ON}: ${said.join(' | ')}`).to.equal(1);
  expect(said[0]).to.contain('#gone');
  expect(holder.querySelector('details').open, `${ON}: CONTROL, closed`).to.equal(false);
  box.querySelector('a').click();
  await until(() => holder.querySelector('details').open, `${ON}: the browser opens the details`, 2000);
});
