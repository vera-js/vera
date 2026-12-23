/**
 * **The menu at the caret of <vera-markdown-editor> (`./suggest`) in the three engines: what jsdom cannot answer.** Where it stands, at the window's
 * edge, as the page scrolls and on a line that goes right to left; real keys, a press, and a composition. What opens it and what a choice writes is
 * `tests/markdown-editor-suggest.test.mjs`'s.
 */
import './production-skips.js';
import { expect } from '@esm-bundle/chai';
import { EditorView } from '@codemirror/view';
import { sendKeys, sendMouse } from '@web/test-runner-commands';
import '../../packages/components/markdown-editor/dist/development/vera-markdown-editor.js';
import { suggest } from '../../packages/components/markdown-editor/dist/development/vera-markdown-editor-suggest.js';
import { ON } from './engine.js';
import { until } from './until.js';

const MOD = /Mac|iPhone|iPad/.test(navigator.platform) ? 'Meta' : 'Control';
const ITEMS = [
  { label: 'Heading', command: 'heading', value: '2', group: 'Text', icon: 'H' },
  { label: 'Quote', command: 'quote', group: 'Text' },
  { label: 'Bullet list', command: 'bullets', group: 'Lists', note: 'One under the other' },
  { label: 'Tasks', command: 'tasks', group: 'Lists' },
  { label: 'Link', insert: '[words](https://)', select: [1, 6] },
];

let box;
beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
});
afterEach(() => {
  box.remove();
  window.scrollTo(0, 0);
});

/** The editor in `around`, with the caret at the text's end. */
const place = async (text = '', around = box) => {
  const host = document.createElement('vera-markdown-editor');
  const field = Object.assign(document.createElement('textarea'), { rows: 6, cols: 40, value: text });
  field.setAttribute('aria-label', 'Text');
  host.append(field);
  host.plugins = [suggest({ triggers: [{ open: '/', label: 'Blocks', items: ITEMS }] })];
  around.append(host);
  let there = false;
  /** It answers false until the element serves its textarea. */
  await until(() => {
    void host.ready().then((answer) => (there ||= answer));
    return there;
  }, `${ON}: the live editor`, 5000);
  const view = EditorView.findFromDOM(host.querySelector('[data-vera-part="editor"]'));
  view.focus();
  view.dispatch({ selection: { anchor: text.length } });
  return { host, field, view };
};
const listIn = (host) => host.querySelector('[role="listbox"]');
/** The list's box and the sign's line, once CodeMirror has put the list somewhere. */
const measured = ({ host, view }) => {
  const list = listIn(host)?.getBoundingClientRect();
  return list !== undefined && list.top > -1000 ? { list, sign: view.coordsAtPos(view.state.doc.toString().lastIndexOf('/'), 1) } : null;
};
const placed = (one) => until(() => measured(one), () => `${ON}: a list with a place, at ${listIn(one.host)?.getBoundingClientRect().top}`, 2000);
const near = (a, b, by = 2) => Math.abs(a - b) <= by;

it('real keys: a sign opens it under itself, a letter narrows it, Enter chooses, and one undo brings the typed text back', async () => {
  const one = await place('one\n');
  await sendKeys({ type: '/' });
  const { list, sign } = await placed(one);
  expect([near(list.left, sign.left), list.top >= sign.bottom, list.top - sign.bottom < 12], `${ON}: ${JSON.stringify([list, sign])}`).to.deep.equal([true, true, true]);
  await sendKeys({ press: 'ArrowDown' });
  expect(listIn(one.host).querySelector('[aria-selected="true"]').textContent, ON).to.contain('Quote');
  await sendKeys({ type: 'bul' });
  expect(listIn(one.host).querySelectorAll('[role="option"]').length, ON).to.equal(1);
  await sendKeys({ press: 'Enter' });
  expect([one.field.value, listIn(one.host), one.view.hasFocus], ON).to.deep.equal(['one\n- ', null, true]);
  await sendKeys({ press: `${MOD}+z` });
  expect(one.field.value, ON).to.equal('one\n/bul');
});

it('Tab chooses while it is open and leaves the text once it is not; Escape is spent on it, so a dialog around stays', async () => {
  const dialog = box.appendChild(document.createElement('dialog'));
  dialog.showModal();
  const one = await place('', dialog);
  const after = dialog.appendChild(document.createElement('input'));
  await sendKeys({ type: '/ta' });
  await sendKeys({ press: 'Tab' });
  expect([one.field.value, one.view.hasFocus], ON).to.deep.equal(['- [ ] ', true]);
  await sendKeys({ press: 'Backspace' });
  await sendKeys({ type: ' /' });
  await placed(one);
  await sendKeys({ press: 'Escape' });
  expect([listIn(one.host), dialog.open, one.view.hasFocus], ON).to.deep.equal([null, true, true]);
  await sendKeys({ press: 'Tab' });
  await until(() => document.activeElement === after, () => `${ON}: Tab leaves, and focus is on ${document.activeElement.localName}`, 2000);
});

it('a press on a row chooses it and the focus never leaves the text', async () => {
  const one = await place('');
  await sendKeys({ type: '/' });
  await placed(one);
  let lost = 0;
  one.view.contentDOM.addEventListener('blur', () => lost++);
  const { left, top, width, height } = listIn(one.host).querySelectorAll('[role="option"]')[2].getBoundingClientRect();
  await sendMouse({ type: 'click', position: [Math.round(left + width / 2), Math.round(top + height / 2)] });
  await until(() => one.field.value === '- ', () => `${ON}: the choice, in ${JSON.stringify(one.field.value)}`, 2000);
  expect([lost, one.view.hasFocus, listIn(one.host)], ON).to.deep.equal([0, true, null]);
});

it('at the window\'s foot it stands above the line, and on it when fewer rows are left', async () => {
  box.style.cssText = 'position: fixed; inset-block-end: 0; inset-inline-start: 20px';
  const one = await place('\n\n\n\n\n');
  await sendKeys({ type: '/' });
  const first = await placed(one);
  expect(first.list.bottom <= first.sign.top, `${ON}: ${JSON.stringify(first)}`).to.equal(true);
  await sendKeys({ type: 'bul' });
  await until(() => {
    const { list, sign } = measured(one);
    return list.height < first.list.height && list.bottom <= sign.top && sign.top - list.bottom < 12;
  }, () => `${ON}: a shorter list on the line, ${listIn(one.host)?.getBoundingClientRect().bottom}`, 2000);
});

it('it goes with the text as the page scrolls', async () => {
  box.style.cssText = 'padding-block: 300px 3000px';
  const one = await place('');
  await sendKeys({ type: '/' });
  const before = await placed(one);
  window.scrollTo(0, 120);
  await until(() => {
    const { list, sign } = measured(one);
    return sign.top < before.sign.top - 100 && near(list.top - sign.bottom, before.list.top - before.sign.bottom);
  }, () => `${ON}: the list at the sign, ${listIn(one.host)?.getBoundingClientRect().top}`, 2000);
});

it('on a line that goes the other way than the page it begins where the sign does, both ways round', async () => {
  for (const [dir, text, side] of [['ltr', 'שלום ', 'right'], ['rtl', 'words ', 'left'], ['rtl', 'שלום ', 'right']]) {
    const around = box.appendChild(document.createElement('div'));
    around.dir = dir;
    around.style.cssText = 'inline-size: 600px; margin-inline: auto';
    const one = await place(text, around);
    await sendKeys({ type: '/' });
    await until(() => {
      const { list, sign } = measured(one);
      return near(list[side], sign.left, 3);
    }, () => `${ON}: ${dir}, ${text}: the list's ${side} at the sign, ${listIn(one.host)?.getBoundingClientRect()[side]}`, 2000);
    around.remove();
  }
});

it('while a composition runs its Enter is its own, and with none it is the menu\'s', async () => {
  const one = await place('');
  await sendKeys({ type: '/bul' });
  await placed(one);
  const { contentDOM } = one.view;
  const enter = (isComposing, to = contentDOM) => to.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing, bubbles: true, cancelable: true }));
  contentDOM.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true, data: '' }));
  enter(true);
  /** CodeMirror sees no composition in a made event (it reads the engine's), so its own key map answers with a line: what counts is that the menu did not. */
  expect(one.field.value.trim(), `${ON}: no choice`).to.equal('/bul');
  contentDOM.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '' }));

  const two = await place('');
  await sendKeys({ type: '/bul' });
  await placed(two);
  enter(false, two.view.contentDOM);
  expect(two.field.value, `${ON}: CONTROL, the same key outside a composition chooses`).to.equal('- ');
});

it('it is read on its own ground in both schemes: the shared surface and text, and the page\'s rule wins', async () => {
  const sheet = box.appendChild(document.createElement('style'));
  sheet.textContent = '[data-vera-part="suggest-list"] { background: rgb(1, 2, 3) }';
  const one = await place('');
  await sendKeys({ type: '/' });
  await placed(one);
  const list = listIn(one.host);
  expect(getComputedStyle(list).backgroundColor, ON).to.equal('rgb(1, 2, 3)');
  sheet.remove();
  const { backgroundColor, color } = getComputedStyle(list);
  expect([backgroundColor, color, getComputedStyle(list.parentElement).backgroundColor], ON).to.deep.equal(['rgb(255, 255, 255)', 'rgb(15, 15, 20)', 'rgba(0, 0, 0, 0)']);
});

it('a box around the editor with its look off takes nothing from the menu; the editor\'s own look off does (CONTROL)', async () => {
  const around = box.appendChild(document.createElement('div'));
  around.setAttribute('data-vera-look', 'none');
  const one = await place('', around);
  const row = async () => {
    await sendKeys({ type: '/' });
    await placed(one);
    return getComputedStyle(listIn(one.host).querySelector('[role="option"]')).paddingTop;
  };
  expect(await row(), ON).to.equal('6px');
  await sendKeys({ press: 'Backspace' });
  await until(() => listIn(one.host) === null, `${ON}: closed`, 2000);
  one.host.setAttribute('data-vera-look', 'none');
  expect(await row(), `${ON}: CONTROL`).to.equal('0px');
});
