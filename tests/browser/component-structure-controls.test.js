/**
 * **More components with no look (`./structure`), against the whole ones**, as `component-structure.test.js` reads the others: a time picker, a
 * code input, a tag input, a rating, a list to sort, a notification center, a signature, a board, a color, a gradient, two lists, rows to repeat, panes and a palette
 * of commands.
 *
 * - Every state of the demos, closed and open (`structure-rows.js`): with no sheet, and with `<name>.css` linked.
 * - The same presses and keys give the same events, values, states and focus.
 * - What each works by with no look: a popup under its button, the dots of a masked code, a handle a finger can drag by, a thumb at its color.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import { wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import { defineAs as timePickerAs } from '../../packages/components/time-picker/dist/development/vera-time-picker-element.js';
import { defineAs as otpInputAs } from '../../packages/components/otp-input/dist/development/vera-otp-input-element.js';
import { defineAs as tagInputAs } from '../../packages/components/tag-input/dist/development/vera-tag-input-element.js';
import { defineAs as ratingAs } from '../../packages/components/rating/dist/development/vera-rating-element.js';
import { defineAs as sortableListAs } from '../../packages/components/sortable-list/dist/development/vera-sortable-list-element.js';
import { defineAs as notificationCenterAs } from '../../packages/components/notification-center/dist/development/vera-notification-center-element.js';
import { defineAs as signaturePadAs } from '../../packages/components/signature-pad/dist/development/vera-signature-pad-element.js';
import { defineAs as kanbanAs } from '../../packages/components/kanban/dist/development/vera-kanban-element.js';
import { defineAs as colorPickerAs } from '../../packages/components/color-picker/dist/development/vera-color-picker-element.js';
import { defineAs as gradientEditorAs } from '../../packages/components/gradient-editor/dist/development/vera-gradient-editor-element.js';
import { defineAs as transferListAs } from '../../packages/components/transfer-list/dist/development/vera-transfer-list-element.js';
import { defineAs as repeaterAs } from '../../packages/components/repeater/dist/development/vera-repeater-element.js';
import { defineAs as splitViewAs } from '../../packages/components/split-view/dist/development/vera-split-view-element.js';
import { defineAs as commandPaletteAs } from '../../packages/components/command-palette/dist/development/vera-command-palette-element.js';
import '../../packages/components/time-picker/dist/development/vera-time-picker-structure.js';
import '../../packages/components/otp-input/dist/development/vera-otp-input-structure.js';
import '../../packages/components/tag-input/dist/development/vera-tag-input-structure.js';
import '../../packages/components/rating/dist/development/vera-rating-structure.js';
import '../../packages/components/sortable-list/dist/development/vera-sortable-list-structure.js';
import '../../packages/components/notification-center/dist/development/vera-notification-center-structure.js';
import '../../packages/components/signature-pad/dist/development/vera-signature-pad-structure.js';
import '../../packages/components/kanban/dist/development/vera-kanban-structure.js';
import '../../packages/components/color-picker/dist/development/vera-color-picker-structure.js';
import '../../packages/components/gradient-editor/dist/development/vera-gradient-editor-structure.js';
import '../../packages/components/transfer-list/dist/development/vera-transfer-list-structure.js';
import '../../packages/components/repeater/dist/development/vera-repeater-structure.js';
import '../../packages/components/split-view/dist/development/vera-split-view-structure.js';
import '../../packages/components/command-palette/dist/development/vera-command-palette-structure.js';
import { ON } from './engine.js';
import { clear, compareDemos, frame, placer, told } from './structure-rows.js';
import { until } from './until.js';

wire([renderer]);
const NAMES = ['time-picker', 'otp-input', 'tag-input', 'rating', 'sortable-list', 'notification-center', 'signature-pad', 'kanban', 'color-picker', 'gradient-editor', 'transfer-list', 'repeater', 'split-view', 'command-palette'];
timePickerAs('whole-time-picker');
otpInputAs('whole-otp-input');
tagInputAs('whole-tag-input');
ratingAs('whole-rating');
sortableListAs('whole-sortable-list');
notificationCenterAs('whole-notification-center');
signaturePadAs('whole-signature-pad');
kanbanAs('whole-kanban');
colorPickerAs('whole-color-picker');
gradientEditorAs('whole-gradient-editor');
transferListAs('whole-transfer-list');
repeaterAs('whole-repeater');
splitViewAs('whole-split-view');
commandPaletteAs('whole-command-palette');
const place = placer(NAMES);
afterEach(clear);
compareDemos(NAMES, place);

const TIME = '<vera-time-picker><label>Start <input type="time" value="09:00"></label></vera-time-picker>';
const CODE = (host = '') => `<vera-otp-input ${host}><input aria-label="Code" maxlength="4"></vera-otp-input>`;
const TAGS = '<vera-tag-input><fieldset><legend>Topics</legend><ul data-vera-part="list"><li><label><input type="checkbox" value="css" checked> css</label></li></ul><label>Add <input data-vera-part="input"></label></fieldset></vera-tag-input>';
const LIST = `<vera-sortable-list><ul>${['Milk', 'Bread', 'Eggs'].map((name) => `<li><button type="button" data-vera-part="handle" aria-label="Move ${name}"></button> ${name}</li>`).join('')}</ul></vera-sortable-list>`;
const INBOX =
  '<vera-notification-center><button type="button" popovertarget="inbox" data-vera-part="trigger">Notifications <span data-vera-part="count"></span></button>' +
  '<div id="inbox" popover data-vera-part="popup" aria-label="Notifications"><button type="button" data-vera-part="read-all">Mark all as read</button>' +
  '<ul role="list"><li data-unread><a href="#one">One</a></li><li data-unread><a href="#two">Two</a></li></ul></div></vera-notification-center>';
const part = (box, name) => box.querySelector(`[data-vera-part="${name}"]`);
const active = (box) => box.getRootNode().activeElement;

it('the same presses and keys give the same events, values, states and focus', async function () {
  this.timeout(30000);
  const run = async (whole) => {
    const heard = [];
    const hear = (box, ...types) => types.forEach((type) => box.addEventListener(type, ({ target }) => heard.push(`${type} ${target.value ?? ''}`), true));
    const out = [];
    const time = await place(TIME, { whole });
    hear(time, 'input', 'change');
    part(time, 'trigger').click();
    await until(() => part(time, 'popup')?.matches(':popover-open') && active(time)?.getAttribute('role') === 'option', `${ON}: the times are open`, 3000);
    out.push(told(time));
    await sendKeys({ press: 'ArrowDown' });
    await sendKeys({ press: 'Enter' });
    await until(() => !part(time, 'popup').matches(':popover-open') && time.querySelector('input').value === '09:30', () => `${ON}: chosen, at ${time.querySelector('input').value}`, 3000);
    await frame();
    out.push(told(time));
    const code = await place(CODE(), { whole });
    hear(code, 'input', 'otpcomplete');
    code.querySelector('input').focus();
    await sendKeys({ type: '1234' });
    await until(() => heard.some((each) => each.startsWith('otpcomplete')), `${ON}: the code is whole`, 3000);
    out.push(told(code));
    const tags = await place(TAGS, { whole });
    hear(tags, 'taginputchange');
    part(tags, 'input').focus();
    await sendKeys({ type: 'html' });
    await sendKeys({ press: 'Enter' });
    await until(() => tags.querySelectorAll('[type="checkbox"]').length === 2, `${ON}: a second tag`, 3000);
    out.push(told(tags));
    await sendKeys({ press: 'Backspace' });
    await sendKeys({ press: 'Backspace' });
    await until(() => tags.querySelectorAll('[type="checkbox"]:checked').length === 1, `${ON}: one tag again`, 3000);
    await frame();
    out.push(told(tags));
    const list = await place(LIST, { whole });
    hear(list, 'beforesortablechange', 'sortablechange');
    list.querySelector('button').focus();
    for (const key of ['Space', 'ArrowDown', 'Space']) await sendKeys({ press: key });
    await until(() => heard.some((each) => each.startsWith('sortablechange')), `${ON}: moved`, 3000);
    out.push([...told(list), list.textContent.trim().split(/\s+/).join(' ')]);
    const inbox = await place(INBOX, { whole });
    hear(inbox, 'beforenotificationread', 'notificationread');
    part(inbox, 'trigger').click();
    await until(() => part(inbox, 'popup').matches(':popover-open'), `${ON}: the inbox is open`, 3000);
    out.push([...told(inbox), part(inbox, 'count').textContent]);
    part(inbox, 'read-all').click();
    await until(() => heard.some((each) => each.startsWith('notificationread')), `${ON}: read`, 3000);
    await frame();
    out.push([...told(inbox), part(inbox, 'count').textContent]);
    return [out, heard];
  };
  const [whole, structure] = [await run(true), await run(false)];
  expect(structure, ON).to.deep.equal(whole);
  expect(structure[1].filter((each) => /^(?:change|otpcomplete|sortablechange|notificationread) /.test(each)).map((each) => each.split(' ')[0]), `${ON}: CONTROL, what was done`).to.deep.equal(['change', 'otpcomplete', 'sortablechange', 'notificationread']);
  expect(structure[0][5].at(-1), `${ON}: CONTROL, the order`).to.equal('Bread Milk Eggs');
});

it('with no look a popup is under its button, a masked code shows dots, and a handle takes a finger', async () => {
  const anchored = CSS.supports('position-anchor', '--one');
  const time = await place(TIME);
  part(time, 'trigger').click();
  await until(() => part(time, 'popup')?.matches(':popover-open'), `${ON}: the times`, 3000);
  if (anchored) {
    const [popup, input] = [part(time, 'popup').getBoundingClientRect(), time.querySelector('input').getBoundingClientRect()];
    expect(Math.abs(popup.top - input.bottom - 4), `${ON}: 4 px under the input, from ${input.bottom} to ${popup.top}`).to.be.below(1);
  }
  expect(getComputedStyle(part(time, 'popup')).overflowY, `${ON}: it scrolls`).to.equal('auto');
  part(time, 'popup').hidePopover();
  const inbox = await place(INBOX);
  part(inbox, 'trigger').click();
  await until(() => part(inbox, 'popup').matches(':popover-open'), `${ON}: the inbox`, 3000);
  if (anchored) {
    const [popup, button] = [part(inbox, 'popup').getBoundingClientRect(), part(inbox, 'trigger').getBoundingClientRect()];
    expect(Math.abs(popup.top - button.bottom - 4), `${ON}: 4 px under the button, from ${button.bottom} to ${popup.top}`).to.be.below(1);
  }
  part(inbox, 'popup').hidePopover();
  const dots = async (host) => getComputedStyle((await place(CODE(host))).querySelector('input')).webkitTextSecurity;
  expect([await dots('masked'), await dots('')], `${ON}: dots, and CONTROL none`).to.deep.equal(['disc', 'none']);
  const list = await place(`<style>button { touch-action: manipulation }</style>${LIST}`);
  expect(getComputedStyle(part(list, 'handle')).touchAction, `${ON}: over a rule of the page`).to.equal('none');
});

const BOARD = `<vera-kanban>${[['todo', ['Fix', 'Paint']], ['done', []]].map(([id, cards]) => `<section aria-label="${id}"><ul data-column="${id}">${cards.map((name) => `<li><button type="button" data-vera-part="handle" aria-label="Move ${name}"></button> ${name}</li>`).join('')}</ul></section>`).join('')}</vera-kanban>`;
const ROW = '<li><input aria-label="Name" name="items[0][name]"><button data-vera-part="remove">Remove</button></li>';
const ROWS = `<vera-repeater name="items"><ol>${ROW}</ol><template>${ROW}</template><button data-vera-part="add">Add</button></vera-repeater>`;
const TWO = `<vera-transfer-list><ul>${['a', 'b'].map((name) => `<li><label><input type="checkbox" name="cols" value="${name}"> ${name}</label></li>`).join('')}</ul><ol data-vera-part="chosen" aria-label="Chosen"></ol></vera-transfer-list>`;
const COLOR = '<vera-color-picker><label>Color <input value="#3366ff"></label></vera-color-picker>';
const GRADIENT = '<vera-gradient-editor><label>Background <input value="linear-gradient(90deg, #ff0000, #0000ff)"></label></vera-gradient-editor>';

it('a board, rows, two lists, a color and a gradient: the same presses and keys give the same events, values, states and focus', async function () {
  this.timeout(30000);
  const run = async (whole) => {
    const heard = [];
    const hear = (box, ...types) => types.forEach((type) => box.addEventListener(type, ({ target }) => heard.push(`${type} ${target.value ?? ''}`), true));
    const out = [];
    const board = await place(BOARD, { whole });
    hear(board, 'beforekanbanchange', 'kanbanchange');
    board.querySelector('button').focus();
    for (const key of ['Space', 'ArrowRight', 'Space']) await sendKeys({ press: key });
    await until(() => board.querySelector('[data-column="done"] li') !== null, `${ON}: moved`, 3000);
    await frame();
    out.push(told(board));
    const rows = await place(ROWS, { whole });
    hear(rows, 'beforerepeaterchange', 'repeaterchange');
    await until(() => part(rows, 'add').type === 'button', `${ON}: served`, 3000);
    part(rows, 'add').click();
    await until(() => rows.querySelectorAll('li').length === 2, `${ON}: a second row`, 3000);
    out.push([...told(rows), ...[...rows.querySelectorAll('input')].map((input) => input.name)]);
    const two = await place(TWO, { whole });
    two.querySelector('[value="b"]').click();
    await until(() => part(two, 'chosen').childElementCount === 1, `${ON}: chosen`, 3000);
    out.push([...told(two), part(two, 'chosen').textContent.trim()]);
    const color = await place(COLOR, { whole });
    await until(() => part(color, 'hue') !== null, `${ON}: the panel`, 3000);
    hear(color, 'input', 'change');
    part(color, 'hue').value = '0';
    for (const type of ['input', 'change']) part(color, 'hue').dispatchEvent(new Event(type, { bubbles: true, composed: true }));
    out.push([...told(color), color.querySelector('input').value]);
    const gradient = await place(GRADIENT, { whole });
    await until(() => part(gradient, 'add') !== null, `${ON}: the stops`, 3000);
    part(gradient, 'add').click();
    await until(() => gradient.querySelectorAll('[data-vera-part="stop"]').length === 3, `${ON}: a third stop`, 3000);
    await frame();
    out.push([...told(gradient), gradient.querySelector('input').value]);
    return [out, heard];
  };
  const [whole, structure] = [await run(true), await run(false)];
  expect(structure, ON).to.deep.equal(whole);
  const [, rows, two, color, gradient] = structure[0];
  expect(rows.slice(-2), `${ON}: CONTROL, each row has its name`).to.deep.equal(['items[0][name]', 'items[1][name]']);
  expect([two.at(-1)[0], color.at(-1)], `${ON}: CONTROL, what was chosen`).to.deep.equal(['b', '#ff3333']);
  expect(gradient.at(-1).split('#').length, `${ON}: CONTROL, three colors in ${gradient.at(-1)}`).to.equal(4);
});

it('with no look a thumb stands at its color, the handles take a finger, a pad has its shape and an empty column a height', async () => {
  const near = (one, other, what) => expect(Math.abs(one - other), `${ON}: ${what}, ${one} for ${other}`).to.be.below(1.5);
  const color = await place(`<style>[data-vera-part="area"] { height: 100px }</style>${COLOR}`);
  await until(() => part(color, 'thumb') !== null, `${ON}: the panel`, 3000);
  const [area, thumb] = [part(color, 'area').getBoundingClientRect(), part(color, 'thumb').getBoundingClientRect()];
  near(thumb.left + thumb.width / 2, area.left + area.width * 0.8, 'at 80% of the area, its saturation');
  near(thumb.top + thumb.height / 2, area.top, 'at its top, its brightness');
  const gradient = await place(`<style>[data-vera-part="bar"] { height: 20px }</style>${GRADIENT}`);
  await until(() => part(gradient, 'handle') !== null, `${ON}: the bar`, 3000);
  const [bar, handle] = [part(gradient, 'bar').getBoundingClientRect(), part(gradient, 'handle').getBoundingClientRect()];
  near(handle.left + handle.width / 2, bar.left, 'the first stop at the start of the bar');
  const board = await place(`<style>button { touch-action: manipulation }</style>${BOARD}`);
  expect([part(color, 'area'), part(gradient, 'handle'), part(board, 'handle')].map((node) => getComputedStyle(node).touchAction), `${ON}: a finger drags`).to.deep.equal(['none', 'none', 'none']);
  const empty = board.querySelector('[data-column="done"]');
  expect(empty.getBoundingClientRect().height, `${ON}: a column with no card can be dropped on`).to.be.at.least(parseFloat(getComputedStyle(empty).fontSize) * 3 - 1);
  const pad = part(await place('<vera-signature-pad><label>Name <input></label></vera-signature-pad>'), 'pad');
  await until(() => pad.querySelector('svg') !== null, `${ON}: the pad`, 3000);
  const { width, height } = pad.querySelector('svg').getBoundingClientRect();
  near(width / height, 2.5, 'five by two');
});

const PANES = '<vera-split-view sizes="100px 1fr" style="inline-size:400px;block-size:100px"><section aria-label="One">One</section><section aria-label="Two">Two</section></vera-split-view>';
const PALETTE = '<vera-command-palette><dialog aria-label="Commands"><input type="search" aria-label="Find"><ul><li><button type="button" value="new">New file</button></li><li><button type="button" value="open">Open file</button></li></ul></dialog></vera-command-palette>';

it('panes and a palette: the same keys give the same events, sizes, states and focus', async () => {
  const run = async (whole) => {
    const heard = [];
    const out = [];
    const panes = await place(PANES, { whole });
    panes.addEventListener('splitviewresize', ({ detail }) => heard.push(`resize ${detail.reason} ${detail.sizes}`));
    await until(() => part(panes, 'divider') !== null, `${ON}: the bar`, 3000);
    part(panes, 'divider').focus();
    await sendKeys({ press: 'ArrowRight' });
    await until(() => heard.length === 1, `${ON}: resized`, 3000);
    out.push([...told(panes), Math.round(panes.querySelector('section').getBoundingClientRect().width)]);
    const palette = await place(PALETTE, { whole });
    palette.addEventListener('click', ({ target }) => heard.push(`run ${target.value}`));
    palette.firstElementChild.show();
    await until(() => palette.querySelector('dialog').open && palette.querySelector('[role="option"]') !== null, `${ON}: open`, 3000);
    await sendKeys({ type: 'open' });
    await until(() => palette.querySelector('[aria-selected="true"]')?.value === 'open', `${ON}: found`, 3000);
    out.push(told(palette));
    await sendKeys({ press: 'Enter' });
    await until(() => heard.length === 2, `${ON}: run`, 3000);
    return [out, heard];
  };
  const [whole, structure] = [await run(true), await run(false)];
  expect(structure, ON).to.deep.equal(whole);
  expect([structure[0][0].at(-1), structure[1][1]], `${ON}: CONTROL, 10 px on, and the command found`).to.deep.equal([110, 'run open']);
});

it('after a reset a palette with no look is in the middle of the window, and ours has its room above; a bar that is off has no pointer of a bar', async () => {
  const RESET = '<style>@layer reset, vera; @layer reset { * { margin: 0 } }</style>';
  const margins = async (whole) => {
    const palette = await place(`${RESET}${PALETTE}`, { whole });
    const dialog = palette.querySelector('dialog');
    palette.lastElementChild.show();
    await until(() => dialog.open, `${ON}: open`, 3000);
    const { top, bottom, left, right } = dialog.getBoundingClientRect();
    dialog.close();
    return { above: top, below: document.documentElement.clientHeight - bottom, before: left, after: document.documentElement.clientWidth - right };
  };
  const [bare, ours] = [await margins(false), await margins(true)];
  expect(Math.abs(bare.above - bare.below), `${ON}: ${bare.above} above, ${bare.below} below`).to.be.below(2);
  for (const { before, after } of [bare, ours]) expect(Math.abs(before - after), `${ON}: ${before} before, ${after} after`).to.be.below(2);
  expect(Math.abs(ours.above - Math.min(innerHeight * 0.15, 128)), `${ON}: ours, ${ours.above} above`).to.be.below(2);
  const cursor = async (more) => {
    const panes = await place(PANES.replace('<vera-split-view', `<vera-split-view ${more}`));
    await until(() => part(panes, 'divider') !== null, `${ON}: the bar`, 3000);
    return getComputedStyle(part(panes, 'divider')).cursor;
  };
  expect([await cursor(''), await cursor('disabled')], ON).to.deep.equal(['col-resize', 'auto']);
});
