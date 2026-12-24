/**
 * **<vera-button> as a page meets it, in jsdom**: the author's control kept where it is and marked, pending's refusals
 * (a press before the author's own handler, a submit whose submitter is the control) with `type` never touched, a
 * control the page swaps, look none, and development's accessible-name warnings with exact counts. Implicit submission,
 * focus, the width and the announcement in the accessibility tree are the browser suite's. Runs against both builds.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSync } from 'esbuild';
import { JSDOM, VirtualConsole } from 'jsdom';
import { ROOT } from '../scripts/packages.mjs';
import { isProduction, load } from './dist.mjs';

/** jsdom reports a submit it cannot navigate as "not implemented"; every row prevents or counts submits itself. */
const virtualConsole = new VirtualConsole();
virtualConsole.on('jsdomError', (error) => {
  if (!/Not implemented: HTMLFormElement/.test(error.message)) throw error;
});
const dom = new JSDOM('<!doctype html><body></body>', { url: 'https://app.example/', pretendToBeVisual: true, virtualConsole });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent', 'MouseEvent', 'MutationObserver'])
  globalThis[key] = dom.window[key];
const said = [];
console.warn = (...args) => said.push(String(args[0]));
const { flush, wire } = await load('core');
wire([(await load('renderer')).renderer]);
await load('vera-components/button');

const settle = async () => {
  flush();
  await Promise.resolve();
  flush();
};
/** A task later: development's warnings are read then. */
const task = () => new Promise((resolve) => dom.window.setTimeout(resolve, 0));
const mount = async (markup) => {
  said.length = 0;
  document.body.innerHTML = markup;
  await settle();
  return document.querySelector('vera-button');
};
const codes = () => said.map((line) => /\(([a-z-]+)\)\s*$/.exec(line)?.[1] ?? line);
const mark = (control) => control.querySelector(':scope > [data-vera-part="pending"]');

test('development says once for a page that the tag goes, with the markup to write in its place; production says nothing', async () => {
  await mount('<vera-button scale="lg" variant="brand" appearance="filled" pending pending-label="Saving" done-label="Saved"><button type="submit">Save</button></vera-button>');
  await task();
  assert.deepEqual(codes(), isProduction ? [] : ['button-tag-goes']);
  if (!isProduction) assert.ok(said[0].includes('<button data-vera-button="lg" data-vera-variant="brand" data-vera-appearance="filled" data-vera-wait="Saving" data-vera-done="Saved">'), said[0]);
  await mount('<vera-button><a href="/next">Next</a></vera-button>');
  await task();
  assert.deepEqual(codes(), [], 'once');
});

test('the markup it prints: at rest the words of a wait are left out, and its setting is not', async () => {
  /** From the source: the line itself is said once for a page, in the row above. */
  const { outputFiles } = buildSync({ absWorkingDir: ROOT, entryPoints: ['packages/components/button/src/button/checks.ts'], bundle: true, write: false, format: 'esm', define: { __DEV__: 'true' }, logLevel: 'silent' });
  const { plainMarkup } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
  const element = await mount('<vera-button pending-label="Saving" pending-mark="none" shape="square"><button type="button">Save</button></vera-button>');
  assert.equal(plainMarkup(element, element.firstElementChild), '<button data-vera-button data-vera-shape="square" data-vera-wait-mark="none">');
});

test("the author's button is kept where it is and marked; the host takes its own mark and renders nothing", async () => {
  const element = await mount('<vera-button variant="brand" appearance="filled" scale="lg"><button id="mine" type="submit">Save</button></vera-button>');
  const button = element.querySelector('button');
  assert.equal(button.id, 'mine');
  assert.equal(element.firstElementChild, button, 'nothing before it');
  assert.equal(element.hasAttribute('data-vera-button-host'), true);
  assert.equal(button.getAttribute('data-vera-button'), 'lg');
  assert.equal(button.getAttribute('data-vera-variant'), 'brand');
  assert.equal(button.getAttribute('data-vera-appearance'), 'filled');
  assert.equal(button.type, 'submit', 'type is the author\'s');
  assert.equal(mark(button), null, 'no pending mark at rest: it is made when pending applies');
  assert.equal(button.childNodes.length, 1, 'the control holds only the author\'s label');
  assert.equal(button.textContent.trim(), 'Save', 'the label is untouched');
  await task();
  assert.deepEqual(codes(), []);
});

test('a size the page wrote on the control stays where the host has none, gives way to one of the host, and is put back', async () => {
  const element = await mount('<vera-button><button type="button" data-vera-button="sm">Save</button></vera-button>');
  const control = element.querySelector('button');
  const size = () => control.getAttribute('data-vera-button');
  assert.equal(size(), 'sm');
  element.setAttribute('scale', 'lg');
  await settle();
  assert.equal(size(), 'lg', 'the host says one: it is the one');
  element.removeAttribute('scale');
  await settle();
  assert.equal(size(), 'sm');
  element.remove();
  await settle();
  assert.equal(size(), 'sm', 'as the page wrote it');
});

test('an unknown look word writes no mark; changing an attribute rewrites the marks; no scale is an empty mark', async () => {
  const element = await mount('<vera-button variant="loud" appearance="filled"><button type="button">Go</button></vera-button>');
  const button = element.querySelector('button');
  assert.equal(button.hasAttribute('data-vera-variant'), false);
  assert.equal(button.getAttribute('data-vera-button'), '');
  element.setAttribute('variant', 'danger');
  element.setAttribute('scale', 'sm');
  await settle();
  assert.equal(button.getAttribute('data-vera-variant'), 'danger');
  assert.equal(button.getAttribute('data-vera-button'), 'sm');
  element.removeAttribute('appearance');
  await settle();
  assert.equal(button.hasAttribute('data-vera-appearance'), false);
});

test('a link stays a link: no role, no type, marked like a button', async () => {
  const element = await mount('<vera-button><a href="/next">Next</a></vera-button>');
  const link = element.querySelector('a');
  assert.equal(link.getAttribute('role'), null);
  assert.equal(link.getAttribute('data-vera-button'), '');
  assert.equal(link.getAttribute('href'), '/next');
});

test('pending: aria-disabled (never disabled), the mark shown, a press refused before the author\'s own handler, and all of it undone', async () => {
  const element = await mount('<vera-button pending><button type="button">Save</button></vera-button>');
  const button = element.querySelector('button');
  let presses = 0;
  button.addEventListener('click', () => presses++);
  assert.equal(button.getAttribute('aria-disabled'), 'true');
  assert.equal(button.disabled, false, 'focus stays possible');
  assert.equal(button.hasAttribute('data-vera-pending'), true);
  assert.equal(button.querySelectorAll('[data-vera-part="pending"]').length, 1, 'exactly one mark while pending');
  assert.equal(mark(button).hidden, false);
  assert.equal(mark(button).getAttribute('aria-hidden'), 'true');
  assert.equal(mark(button).textContent, '', 'the mark carries no text');
  button.click();
  assert.equal(presses, 0, 'refused');
  /** A link's middle press is an auxclick, which opens it in a new tab: refused too, and a right press is left to its menu. */
  let middles = 0;
  button.addEventListener('auxclick', () => middles++);
  const aux = (which) => button.dispatchEvent(new MouseEvent('auxclick', { button: which, bubbles: true, cancelable: true }));
  assert.deepEqual([aux(1), aux(2), middles], [false, true, 1]);
  element.removeAttribute('pending');
  await settle();
  button.click();
  assert.equal(presses, 1, 'CONTROL: a press at rest reaches the author');
  assert.deepEqual([aux(1), middles], [true, 2], 'CONTROL: a middle press at rest is the page\'s');
  assert.equal(button.hasAttribute('aria-disabled'), false);
  assert.equal(button.hasAttribute('data-vera-pending'), false);
  assert.equal(mark(button), null, 'the mark is removed when pending ends');
  element.setAttribute('pending', '');
  await settle();
  assert.equal(button.querySelectorAll('[data-vera-part="pending"]').length, 1, 'pending again: one mark, never two');
});

test('pending-label and done-label: one wait, said once; a label changed meanwhile does not say it is done (CONTROL: it does when pending goes)', async () => {
  const heard = () => [...document.querySelectorAll('[data-vera-announce="polite"] > *')].map((message) => message.textContent);
  /** The hook's own window and grace, 150 ms each, and its write. */
  const later = () => new Promise((resolve) => dom.window.setTimeout(resolve, 500));
  const element = await mount('<vera-button pending pending-label="Saving" done-label="Saved"><button type="button">Save</button></vera-button>');
  await later();
  assert.deepEqual(heard(), ['Saving']);
  element.setAttribute('pending-label', 'Still saving');
  await settle();
  element.setAttribute('done-label', 'Saved, 3 files');
  await settle();
  /** Pending still, by another value: a mark made again would start its turning again. */
  const mark = element.querySelector('[data-vera-part="pending"]');
  assert.ok(mark, 'CONTROL: the mark is there');
  element.setAttribute('pending', 'true');
  await settle();
  assert.equal(element.querySelector('[data-vera-part="pending"]') === mark, true, 'the same mark');
  await later();
  assert.deepEqual(heard(), ['Saving', 'Still saving']);
  assert.equal(element.querySelector('button').getAttribute('aria-disabled'), 'true', 'and it refuses all the while');
  element.removeAttribute('pending');
  await settle();
  await later();
  assert.deepEqual(heard(), ['Saving', 'Still saving', 'Saved, 3 files'], 'CONTROL');
});

test('pending through a move: into a shadow root, and taken out and put back later, the mark is there once and goes with pending', async () => {
  const marks = (element) => element.querySelectorAll('[data-vera-part="pending"]').length;
  const element = await mount('<vera-button pending><button type="button">Save</button></vera-button>');
  const button = element.querySelector('button');
  const there = (where) => assert.deepEqual([marks(element), button.getAttribute('aria-disabled')], [1, 'true'], where);
  there('CONTROL: before');
  const holder = document.body.appendChild(document.createElement('div'));
  holder.attachShadow({ mode: 'open' }).append(element);
  await settle();
  there('moved');
  element.remove();
  await settle();
  document.body.append(element);
  await settle();
  there('put back');
  element.removeAttribute('pending');
  await settle();
  assert.deepEqual([marks(element), button.getAttribute('aria-disabled')], [0, null], 'CONTROL: it goes');
  element.remove();
  holder.remove();
});

test("pending keeps an aria-disabled the author set as theirs, through pending's end and through removal while pending", async () => {
  const element = await mount('<vera-button pending><button type="button" aria-disabled="false">Save</button></vera-button>');
  const button = element.querySelector('button');
  assert.equal(button.getAttribute('aria-disabled'), 'false');
  element.removeAttribute('pending');
  await settle();
  assert.equal(button.getAttribute('aria-disabled'), 'false');
  const removed = await mount('<vera-button pending><button type="button" aria-disabled="false">Save</button></vera-button>');
  const own = removed.querySelector('button');
  assert.ok(mark(own), 'CONTROL: pending shows its mark');
  removed.remove();
  await settle();
  assert.equal(own.getAttribute('aria-disabled'), 'false', 'removed while pending, still the author\'s');
});

test('pending: a submit whose submitter is the control is refused, type never flips, and another submitter still submits', async () => {
  const element = await mount(
    '<form><input name="q"><vera-button pending><button id="save" type="submit">Save</button></vera-button><button id="other" type="submit">Other</button></form>',
  );
  const form = document.querySelector('form');
  const save = document.getElementById('save');
  const other = document.getElementById('other');
  const submits = [];
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submits.push(event.submitter?.id);
  });
  form.requestSubmit(save);
  assert.deepEqual(submits, [], 'requestSubmit(control) refused');
  assert.equal(save.type, 'submit', 'type never flipped');
  form.requestSubmit(other);
  assert.deepEqual(submits, ['other'], 'CONTROL: another submitter is not ours to refuse');
  element.removeAttribute('pending');
  await settle();
  form.requestSubmit(save);
  assert.deepEqual(submits, ['other', 'save'], 'CONTROL: at rest the control submits');
});

test('a control the page swaps takes the marks and the pending state with it; the old one is left as written', async () => {
  const element = await mount('<vera-button variant="brand" pending><button id="a" type="button">A</button></vera-button>');
  const a = element.querySelector('button');
  const b = document.createElement('button');
  b.id = 'b';
  b.textContent = 'B';
  a.replaceWith(b);
  await settle();
  await settle();
  for (const name of ['data-vera-button', 'data-vera-variant', 'data-vera-pending', 'aria-disabled'])
    assert.equal(a.hasAttribute(name), false, `old: ${name}`);
  assert.equal(mark(a), null, 'the old one has no mark');
  assert.equal(b.getAttribute('data-vera-variant'), 'brand');
  assert.equal(b.getAttribute('aria-disabled'), 'true');
  assert.equal(mark(b).hidden, false);
  assert.equal(element.querySelectorAll('[data-vera-part="pending"]').length, 1, 'one mark');
});

test('look none on the host is written onto the control; one the author wrote on the control is theirs', async () => {
  const element = await mount('<vera-button data-vera-look="none"><button type="button">Go</button></vera-button>');
  assert.equal(element.querySelector('button').getAttribute('data-vera-look'), 'none');
  element.removeAttribute('data-vera-look');
  await settle();
  assert.equal(element.querySelector('button').hasAttribute('data-vera-look'), false);
  const own = await mount('<vera-button data-vera-look="none"><button type="button" data-vera-look="custom">Go</button></vera-button>');
  own.removeAttribute('data-vera-look');
  await settle();
  assert.equal(own.querySelector('button').getAttribute('data-vera-look'), 'custom');
});

test("the release puts back what the author wrote on the control, and keeps a value the page wrote since", async () => {
  const element = await mount('<vera-button variant="brand" appearance="filled"><button type="button" data-vera-variant="mine">Go</button></vera-button>');
  const control = element.querySelector('button');
  assert.equal(control.getAttribute('data-vera-variant'), 'brand', 'written over the author');
  control.setAttribute('data-vera-appearance', 'page');
  const swapped = document.createElement('button');
  swapped.textContent = 'Next';
  control.replaceWith(swapped);
  await settle();
  await settle();
  assert.equal(control.getAttribute('data-vera-variant'), 'mine', "the author's value is back");
  assert.equal(control.getAttribute('data-vera-appearance'), 'page', "the page's value since is kept");
  assert.equal(control.hasAttribute('data-vera-button'), false, 'a mark that was absent is taken off');
  assert.equal(swapped.getAttribute('data-vera-variant'), 'brand', 'the new control is marked');
});

test('data-vera-speaks is on the control while it is pending with words of its own, follows them in the same wait, and goes with it (CONTROL: not with the default)', async () => {
  const element = await mount('<vera-button pending><button type="button">Save</button></vera-button>');
  const button = element.querySelector('button');
  const now = () => [button.hasAttribute('data-vera-pending'), button.hasAttribute('data-vera-speaks')];
  const write = async (name, value) => {
    if (value === null) element.removeAttribute(name);
    else element.setAttribute(name, value);
    await settle();
    return now();
  };
  assert.deepEqual(now(), [true, false], 'CONTROL');
  assert.deepEqual(await write('pending-label', 'Saving'), [true, true]);
  assert.deepEqual(await write('pending-label', ''), [true, false]);
  assert.deepEqual(await write('pending-label', 'Saving'), [true, true]);
  assert.deepEqual(await write('pending', null), [false, false]);
  assert.deepEqual(await write('pending', ''), [true, true]);
});

test('pending-mark="none": no mark and the label is left alone, and all else of pending stays; in mid-wait it goes and comes back in the same wait (CONTROL: without it)', async () => {
  const element = await mount('<vera-button pending pending-mark="none" pending-label="Removing"><button type="button">Removing 40%</button></vera-button>');
  const button = element.querySelector('button');
  let presses = 0;
  button.addEventListener('click', () => presses++);
  const now = () => {
    button.click();
    return [mark(button) !== null, button.getAttribute('data-vera-pending'), button.getAttribute('aria-disabled'), button.textContent, presses];
  };
  assert.deepEqual(now(), [false, 'none', 'true', 'Removing 40%', 0]);
  element.removeAttribute('pending-mark');
  await settle();
  assert.deepEqual(now(), [true, '', 'true', 'Removing 40%', 0], 'CONTROL: the mark comes');
  element.setAttribute('pending-mark', 'none');
  await settle();
  assert.deepEqual(now(), [false, 'none', 'true', 'Removing 40%', 0], 'and goes');
  element.setAttribute('pending-mark', 'other');
  await settle();
  assert.deepEqual(now(), [true, '', 'true', 'Removing 40%', 0], 'an unknown value is ignored');
  element.removeAttribute('pending');
  await settle();
  assert.deepEqual(now(), [false, null, null, 'Removing 40%', 1], 'at rest');
});

test('while pending, a label change writes no mark again, and a variant change writes the new one and keeps the wait (CONTROL: the variant is written)', async () => {
  const element = await mount('<vera-button variant="brand" pending pending-label="Saving"><button type="button">Save</button></vera-button>');
  const button = element.querySelector('button');
  const writes = [];
  const own = button.setAttribute.bind(button);
  button.setAttribute = (name, value) => {
    if (name === 'data-vera-variant') writes.push(value);
    own(name, value);
  };
  const waiting = mark(button);
  assert.ok(waiting, 'CONTROL: pending shows its mark');
  element.setAttribute('pending-label', 'Still saving');
  await settle();
  assert.deepEqual(writes, [], 'a label change rewrites no mark');
  element.setAttribute('variant', 'danger');
  await settle();
  assert.deepEqual(writes, ['danger'], 'the new variant, written once');
  assert.equal(button.getAttribute('data-vera-variant'), 'danger');
  assert.equal(mark(button) === waiting, true, 'the same wait: its mark is not made again');
});

test('removed while pending, the control is left as the author wrote it: no marks, no pending mark, no aria-disabled', async () => {
  const element = await mount('<vera-button variant="brand" pending><button type="button">Save</button></vera-button>');
  const button = element.querySelector('button');
  assert.equal(button.getAttribute('aria-disabled'), 'true', 'CONTROL: pending refuses');
  assert.ok(mark(button), 'CONTROL: pending shows its mark');
  element.remove();
  await settle();
  for (const name of ['data-vera-button', 'data-vera-variant', 'data-vera-pending']) assert.equal(button.hasAttribute(name), false, name);
  assert.equal(mark(button), null, 'no pending mark');
  assert.equal(button.hasAttribute('aria-disabled'), false, 'aria-disabled taken off');
});

test("a control inside another custom element is that component's, never served", async () => {
  const element = await mount('<vera-button><x-menu><button type="button">Theirs</button></x-menu><button type="button">Mine</button></vera-button>');
  assert.equal(element.querySelector('x-menu button').hasAttribute('data-vera-button'), false);
  assert.equal(element.querySelector(':scope > button').getAttribute('data-vera-button'), '');
});

/** The corpus: each markup and the exact codes development says for it (production says nothing). */
const CORPUS = [
  ['<vera-button><button type="button">Save</button></vera-button>', []],
  ['<vera-button><button type="button" aria-label="Close"><svg aria-hidden="true"></svg></button></vera-button>', []],
  ['<vera-button><button type="button"><svg><title>Close</title></svg></button></vera-button>', []],
  ['<vera-button><button type="button"><img src="x.png" alt="Search"></button></vera-button>', []],
  ['<span id="l">Delete file</span><vera-button><button type="button" aria-labelledby="l">Delete</button></vera-button>', []],
  ['<vera-button><button type="button" aria-label="Save draft now">Save draft</button></vera-button>', []],
  ['<vera-button><button type="button" title="Settings"><svg aria-hidden="true"></svg></button></vera-button>', []],
  ['<vera-button><button type="button"><svg aria-hidden="true"></svg></button></vera-button>', ['button-no-name']],
  ['<vera-button><button type="button"><img src="x.png"></button></vera-button>', ['button-no-name']],
  ['<vera-button><button type="button" aria-label="  ">Save</button></vera-button>', ['button-empty-name']],
  ['<vera-button><button type="button" aria-labelledby="missing">Save</button></vera-button>', ['button-empty-name']],
  /** An aria-labelledby that names nothing is passed over for the aria-label, as the engines do. */
  ['<vera-button><button type="button" aria-labelledby="missing" aria-label="Save">Save</button></vera-button>', []],
  ['<vera-button><button type="button" aria-label="Submit form">Send</button></vera-button>', ['button-name-mismatch']],
  ['<vera-button>Save</vera-button>', ['button-no-control']],
  ['<vera-button href="/x"><a href="/x">Next</a></vera-button>', ['button-href-on-host']],
];

test('development: the accessible-name corpus says exactly its codes, and production says nothing', async () => {
  assert.ok(CORPUS.length >= 15, 'CONTROL: the corpus has its rows');
  let warned = 0;
  for (const [markup, expected] of CORPUS) {
    await mount(markup);
    await task();
    assert.deepEqual(codes(), isProduction ? [] : expected, markup);
    warned += said.length;
  }
  assert.equal(warned, isProduction ? 0 : 7, 'the exact count');
  if (!isProduction) {
    await mount('<vera-button><button type="button" aria-label="Submit form">Send</button></vera-button>');
    await task();
    assert.match(said[0], /^\[vera\] /);
    assert.match(said[0], /"Submit form"/);
    assert.match(said[0], /"Send"/);
  }
});

test('the pending mark is not read as the name, and a pending button keeps its name', async () => {
  await mount('<vera-button pending><button type="button">Save</button></vera-button>');
  await task();
  assert.deepEqual(codes(), []);
});
