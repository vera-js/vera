/**
 * **More components with no look (`./structure`), against the whole ones**, as `component-structure.test.js` reads the others: a time picker, a
 * code input, a tag input, a rating, a list to sort and a notification center.
 *
 * - Every state of the demos, closed and open (`structure-rows.js`): with no sheet, and with `<name>.css` linked.
 * - The same presses and keys give the same events, values, states and focus.
 * - What each works by with no look: a popup under its button, the dots of a masked code, a handle a finger can drag by.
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
import '../../packages/components/time-picker/dist/development/vera-time-picker-structure.js';
import '../../packages/components/otp-input/dist/development/vera-otp-input-structure.js';
import '../../packages/components/tag-input/dist/development/vera-tag-input-structure.js';
import '../../packages/components/rating/dist/development/vera-rating-structure.js';
import '../../packages/components/sortable-list/dist/development/vera-sortable-list-structure.js';
import '../../packages/components/notification-center/dist/development/vera-notification-center-structure.js';
import { ON } from './engine.js';
import { clear, compareDemos, frame, placer, told } from './structure-rows.js';
import { until } from './until.js';

wire([renderer]);
const NAMES = ['time-picker', 'otp-input', 'tag-input', 'rating', 'sortable-list', 'notification-center'];
timePickerAs('whole-time-picker');
otpInputAs('whole-otp-input');
tagInputAs('whole-tag-input');
ratingAs('whole-rating');
sortableListAs('whole-sortable-list');
notificationCenterAs('whole-notification-center');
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
