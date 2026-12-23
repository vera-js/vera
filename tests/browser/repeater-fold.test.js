/**
 * **A row of <vera-repeater> that folds, in the three engines**: what its button shows and hides, the state through a move, a copy, a
 * removal undone and a new row; an invalid field in a folded row at a submit; find-in-page; where focus goes; and everything given back.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import '../../packages/components/repeater/dist/development/vera-repeater.js';
import { ON } from './engine.js';
import { until } from './until.js';

const row = (index, value, more = '', id = `f${index}`) =>
  `<li><button type="button" data-vera-part="fold" hidden${more}>Details</button><button type="button" data-vera-part="later">L</button><button type="button" data-vera-part="copy">C</button><button type="button" data-vera-part="remove">R</button>
    <div data-vera-part="body"><input id="${id}" aria-label="Name" name="items[${index}][name]" value="${value}" required></div></li>`;

let box;
let form;
let host;
beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
});
afterEach(() => box.remove());
const rows = () => [...host.querySelector('ol').children];
const part = (name, at) => rows()[at].querySelector(`[data-vera-part="${name}"]`);
const field = (at) => rows()[at].querySelector('input');
/** What the user sees: the field has a box that is drawn. */
const isOpen = (at) => field(at).checkVisibility();
/** What each row says and what it shows, which must agree. */
const open = () =>
  rows().map((_, at) => {
    const said = part('fold', at).getAttribute('aria-expanded');
    return said === String(isOpen(at)) ? isOpen(at) : `says ${said}, shows ${isOpen(at)}`;
  });
const place = async (attributes = '', second = '') => {
  box.innerHTML = `<form><vera-repeater name="items" ${attributes}><ol>${row(0, 'a')}${row(1, 'b', second)}${row(2, 'c')}</ol>
    <template>${row(0, '', '', '{id}')}</template><button type="button" data-vera-part="add">A</button><button type="button" data-vera-part="undo" hidden>U</button></vera-repeater><button id="send">Send</button></form>`;
  form = box.firstElementChild;
  host = form.firstElementChild;
  await until(() => part('fold', 0).hidden === false, 'the buttons to be served', 4000);
};

it('the button hides and shows its own row, a row can be served folded, and folded fields are sent', async () => {
  await place('', ' aria-expanded="false"');
  expect(open(), ON).to.deep.equal([true, false, true]);
  part('fold', 0).click();
  part('fold', 1).click();
  expect(open(), ON).to.deep.equal([false, true, true]);
  expect([...new FormData(form).values()], ON).to.deep.equal(['a', 'b', 'c']);
  part('fold', 1).focus();
  await sendKeys({ press: 'Enter' });
  await until(() => open()[1] === false, `${ON}: by the keys`, 2000);
  expect(document.activeElement === part('fold', 1), `${ON}: focus stays on it`).to.equal(true);
});

it('a moved row keeps its state, an undone removal too, and a copy and a new row are open', async () => {
  await place();
  part('fold', 0).click();
  part('later', 0).click();
  expect([open(), field(1).value], `${ON}: moved`).to.deep.equal([[true, false, true], 'a']);
  part('remove', 1).click();
  expect(open(), `${ON}: CONTROL, it is gone`).to.deep.equal([true, true]);
  host.querySelector('[data-vera-part="undo"]').click();
  expect([open(), field(1).value], `${ON}: back`).to.deep.equal([[true, false, true], 'a']);
  part('copy', 1).click();
  expect([open(), field(2).value], `${ON}: a copy of a folded row`).to.deep.equal([[true, false, true, true], 'a']);
  host.querySelector('[data-vera-part="add"]').click();
  expect(open(), `${ON}: a new row`).to.deep.equal([true, false, true, true, true]);
});

/** What a plain form does here, for a row whose field was given no focus: whether the engine focuses an invalid field at all, now. */
const plainly = async () => {
  const plain = document.body.appendChild(document.createElement('form'));
  plain.innerHTML = '<input required aria-label="Plain">';
  plain.requestSubmit();
  await new Promise((resolve) => setTimeout(resolve, 500));
  const has = document.activeElement === plain.firstElementChild;
  plain.remove();
  return `a plain form's invalid field ${has ? 'has' : 'has not'} the focus`;
};
/** As `until`, and says what a plain form does where it fails. */
const focused = async (is, what) => {
  try {
    await until(is, what, 4000);
  } catch (error) {
    throw new Error(`${error.message}; ${await plainly()}`);
  }
};

it('a submit with an invalid field in a folded row opens that row and focuses the field (CONTROL: a valid folded row stays, and it submits)', async () => {
  await place();
  let sent = 0;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    sent++;
  });
  part('fold', 0).click();
  part('fold', 1).click();
  field(1).value = '';
  form.requestSubmit();
  expect([open(), sent], ON).to.deep.equal([[false, true, true], 0]);
  await focused(() => document.activeElement === field(1), () => `${ON}: focus, not ${document.activeElement?.outerHTML.slice(0, 80)}; the page has it: ${document.hasFocus()}; drawn: ${field(1).checkVisibility()}`);
  field(1).value = 'b';
  part('fold', 1).click();
  form.requestSubmit();
  expect([open(), sent], `${ON}: CONTROL`).to.deep.equal([[false, false, true], 1]);
});

it('what find-in-page finds in a folded row opens it, where the browser has it; elsewhere the row is plain hidden', async () => {
  await place();
  part('fold', 1).click();
  const body = part('body', 1);
  const can = 'onbeforematch' in body && CSS.supports('content-visibility', 'hidden');
  expect(body.getAttribute('hidden'), ON).to.equal(can ? 'until-found' : '');
  /** As the engine tells it, before it shows what it found. */
  body.dispatchEvent(new Event('beforematch', { bubbles: true }));
  expect(open(), ON).to.deep.equal([true, true, true]);
});

it('focus-on="field" goes to the row where its field is folded away (CONTROL: open, to the field)', async () => {
  await place('focus-on="field"');
  part('remove', 1).click();
  expect(document.activeElement === field(0), `${ON}: CONTROL`).to.equal(true);
  part('fold', 0).click();
  part('remove', 1).click();
  expect(document.activeElement === rows()[0], ON).to.equal(true);
});

it('a repeater in a folded row keeps its own rows, and an invalid field in it opens both', async () => {
  const inner = `<vera-repeater name="items[0][more]"><ul><li><button type="button" data-vera-part="fold" hidden>D</button><div data-vera-part="body"><input id="deep" aria-label="Deep" name="items[0][more][0][x]" required></div></li></ul></vera-repeater>`;
  box.innerHTML = `<form><vera-repeater name="items"><ol><li><button type="button" data-vera-part="fold" hidden>D</button><div data-vera-part="body">${inner}</div></li></ol></vera-repeater></form>`;
  const [outside, inside] = box.querySelectorAll('[data-vera-part="fold"]');
  await until(() => !outside.hidden && !inside.hidden, 'both to be served', 4000);
  const states = () => [outside, inside].map((button) => button.getAttribute('aria-expanded'));
  inside.click();
  expect(states(), `${ON}: the inner alone`).to.deep.equal(['true', 'false']);
  outside.click();
  expect(states(), `${ON}: CONTROL`).to.deep.equal(['false', 'false']);
  box.firstElementChild.requestSubmit();
  expect(states(), ON).to.deep.equal(['true', 'true']);
  await focused(() => document.activeElement?.id === 'deep', `${ON}: focus`);
});

it('taken out, a folded row is open and its button as it was written; a repeater with none has nothing written (CONTROL)', async () => {
  await place('', ' aria-expanded="false"');
  part('fold', 0).click();
  expect(open(), 'CONTROL').to.deep.equal([false, false, true]);
  const [first, second] = [0, 1].map((at) => [part('fold', at), part('body', at)]);
  host.remove();
  await until(() => first[0].hidden, 'it to be given back', 4000);
  expect([first, second].map(([button, body]) => [button.getAttribute('aria-expanded'), body.hasAttribute('hidden')]), ON).to.deep.equal([[null, false], ['false', false]]);
  box.innerHTML = '<vera-repeater><ul><li><button data-vera-part="remove">R</button><p data-vera-part="body">x</p></li></ul></vera-repeater>';
  const plain = box.querySelector('[data-vera-part="remove"]');
  await until(() => plain.type === 'button', 'the plain one to be served', 4000);
  expect([plain.hasAttribute('aria-expanded'), box.querySelector('p').hasAttribute('hidden')]).to.deep.equal([false, false]);
});

it('development says when a fold button has nothing to fold (CONTROL: not when it has)', async () => {
  const { warn } = console;
  const heard = [];
  console.warn = (...args) => heard.push(String(args[0]));
  try {
    const fold = '<button type="button" data-vera-part="fold" hidden>D</button>';
    box.innerHTML = `<vera-repeater><ul><li>${fold}<p data-vera-part="body">x</p></li></ul></vera-repeater><vera-repeater><ul><li>${fold}</li></ul></vera-repeater>`;
    await until(() => heard.some((line) => line.includes('repeater-no-body')), 'the warning', 3000);
    expect(heard.filter((line) => line.includes('repeater-no-body')).length, 'CONTROL: not for the first').to.equal(1);
  } finally {
    console.warn = warn;
  }
});
