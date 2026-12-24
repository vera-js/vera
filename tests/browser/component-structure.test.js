/**
 * **A component with no look (`./structure`), against the whole one, and with directives and motion on it.**
 *
 * The two register one tag, so the whole one is here under tags of its own (`defineAs`), and each kind is in shadow roots of its own: the look
 * is keyed on marks that both write, and a document that has it dresses both.
 *
 * - Every state of the demos, closed and open: with no sheet it computes what the whole one does under `data-vera-look="none"`, and with
 *   `<name>.css` linked what the whole one does with its look.
 * - A press, the keys and Escape give the same events, attributes and focus.
 * - A directive on what a component declares follows it both ways, and what a component writes itself stays the component's.
 * - Motion on what opens plays at each opening, never at rest; none of it starts by scrolling into view.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import { wireDirectives } from '../../packages/directives/dist/development/vera-directives-core.js';
import { reactivity, wirePayloads } from '../../packages/directives/dist/development/vera-directives-reactivity.js';
import { expressions } from '../../packages/directives/dist/development/vera-directives-expressions.js';
import { interactions } from '../../packages/directives/dist/development/vera-directives-interactions.js';
import { wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import { motionHost } from '../../packages/motion/dist/development/vera-motion-host.js';
import { intersection } from '../../packages/motion/dist/development/vera-motion-intersection.js';
import { defineAs as tabsAs } from '../../packages/components/tabs/dist/development/vera-tabs-element.js';
import { defineAs as dialogAs } from '../../packages/components/dialog/dist/development/vera-dialog-element.js';
import { defineAs as comboboxAs } from '../../packages/components/combobox/dist/development/vera-combobox-element.js';
import { defineAs as carouselAs } from '../../packages/components/carousel/dist/development/vera-carousel-element.js';
import { defineAs as lightboxAs } from '../../packages/components/lightbox/dist/development/vera-lightbox-element.js';
import { defineAs as buttonAs } from '../../packages/components/button/dist/development/vera-button-element.js';
import { defineAs as switchAs } from '../../packages/components/switch/dist/development/vera-switch-element.js';
import { defineAs as inputAs } from '../../packages/components/input/dist/development/vera-input-element.js';
import { defineAs as menuAs } from '../../packages/components/menu/dist/development/vera-menu-element.js';
import { defineAs as menubarAs } from '../../packages/components/menubar/dist/development/vera-menubar-element.js';
import { defineAs as radioGroupAs } from '../../packages/components/radio-group/dist/development/vera-radio-group-element.js';
import { defineAs as checkboxAs } from '../../packages/components/checkbox/dist/development/vera-checkbox-element.js';
import { defineAs as fieldAs } from '../../packages/components/field/dist/development/vera-field-element.js';
import { defineAs as listboxAs } from '../../packages/components/listbox/dist/development/vera-listbox-element.js';
import { defineAs as toastAs } from '../../packages/components/toast/dist/development/vera-toast-element.js';
import { defineAs as calendarAs } from '../../packages/components/calendar/dist/development/vera-calendar-element.js';
import { defineAs as datePickerAs } from '../../packages/components/date-picker/dist/development/vera-date-picker-element.js';
import '../../packages/components/tabs/dist/development/vera-tabs-structure.js';
import '../../packages/components/listbox/dist/development/vera-listbox-structure.js';
import '../../packages/components/toast/dist/development/vera-toast-structure.js';
import '../../packages/components/calendar/dist/development/vera-calendar-structure.js';
import '../../packages/components/date-picker/dist/development/vera-date-picker-structure.js';
import '../../packages/components/radio-group/dist/development/vera-radio-group-structure.js';
import '../../packages/components/checkbox/dist/development/vera-checkbox-structure.js';
import '../../packages/components/field/dist/development/vera-field-structure.js';
import '../../packages/components/menu/dist/development/vera-menu-structure.js';
import '../../packages/components/menubar/dist/development/vera-menubar-structure.js';
import '../../packages/components/button/dist/development/vera-button-structure.js';
import '../../packages/components/switch/dist/development/vera-switch-structure.js';
import '../../packages/components/input/dist/development/vera-input-structure.js';
import '../../packages/components/dialog/dist/development/vera-dialog-structure.js';
import '../../packages/components/combobox/dist/development/vera-combobox-structure.js';
import '../../packages/components/carousel/dist/development/vera-carousel-structure.js';
import '../../packages/components/lightbox/dist/development/vera-lightbox-structure.js';
import { ON } from './engine.js';
import { ever, until } from './until.js';

wire([renderer]);
wirePayloads({ tabchange: { value: (event) => event.detail.value } });
wireDirectives([motionHost, intersection, expressions, reactivity, interactions]);
const NAMES = ['tabs', 'dialog', 'combobox', 'carousel', 'lightbox', 'button', 'switch', 'input', 'menu', 'menubar', 'radio-group', 'checkbox', 'field', 'listbox', 'toast', 'calendar', 'date-picker'];
/** What stands inside another in its demos has a sheet of its own. */
const LINKS = { menubar: ['menubar', 'menu'], field: ['field', 'input'] };
tabsAs('whole-tabs');
dialogAs('whole-dialog');
comboboxAs('whole-combobox');
carouselAs('whole-carousel');
lightboxAs('whole-lightbox');
buttonAs('whole-button');
switchAs('whole-switch');
inputAs('whole-input');
menuAs('whole-menu');
menubarAs('whole-menubar');
radioGroupAs('whole-radio-group');
checkboxAs('whole-checkbox');
fieldAs('whole-field');
listboxAs('whole-listbox');
toastAs('whole-toast');
calendarAs('whole-calendar');
datePickerAs('whole-date-picker');
const demos = (await (await fetch('/demo-markups')).json()).filter(({ name }) => NAMES.includes(name));

const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
const made = [];
afterEach(() => {
  for (const node of made.splice(0)) node.remove();
});
/** The markup in a shadow root, as the structure or as the whole one, with `css` linked in the root first. */
const place = async (markup, { whole = false, off = false, css = null } = {}) => {
  const holder = document.body.appendChild(document.createElement('div'));
  made.push(holder);
  const root = holder.attachShadow({ mode: 'open' });
  for (const name of css === null ? [] : (LINKS[css] ?? [css])) {
    const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: `/packages/components/${name}/dist/vera-${name}.css` });
    const loaded = new Promise((resolve, reject) => Object.assign(link, { onload: resolve, onerror: () => reject(new Error(`no ${name}.css`)) }));
    root.append(link);
    await loaded;
  }
  const box = root.appendChild(document.createElement('div'));
  /** A date picker makes its calendar by the registered tag, whichever kind it is itself: one that is written in it stays that one too. */
  const own = NAMES.filter((name) => name !== 'calendar' || !markup.includes('<vera-date-picker')).join('|');
  box.innerHTML = markup.replaceAll(new RegExp(`<(/?)vera-(${own})(?=[\\s>])`, 'g'), (_, end, name) => `<${end}${whole ? 'whole' : 'vera'}-${name}${off && !end ? ' data-vera-look="none"' : ''}`);
  await frame();
  await frame();
  /** One dot for each screen of slides comes with the first layout. */
  for (const pages of box.querySelectorAll('[data-vera-part="pages"]')) await until(() => pages.childElementCount > 0, `${ON}: the page dots`, 2000);
  return box;
};
const shown = (box) => box.querySelectorAll('dialog:not([open]), [data-vera-part="list"][popover], [data-vera-part="menu"][popover], [data-vera-date-picker="popup"]');
/** Every computed value of every element and of what it draws, moves left out: they are read in their own rows. */
const read = (box) =>
  [...box.querySelectorAll('*')].map((node) => [null, '::before', '::after'].map((pseudo) => {
    const style = getComputedStyle(node, pseudo);
    if (pseudo !== null && (style.content === 'none' || style.content === 'normal')) return '';
    return [...style].filter((property) => !/^(?:-webkit-)?(?:transition|animation)|anchor|^overlay$/.test(property)).map((property) => `${property}: ${style.getPropertyValue(property)}`);
  }));
/** The first five values in which two boxes differ, by element. */
const apart = (one, other, box) => {
  const nodes = [...box.querySelectorAll('*')];
  const out = [];
  one.forEach((pseudos, i) => pseudos.forEach((values, k) => {
    const against = other[i]?.[k] ?? [];
    if (values.length !== against.length) out.push(`<${nodes[i].localName}> ${k}: drawn in one alone`);
    else for (let j = 0; j < values.length; j++) if (values[j] !== against[j]) out.push(`<${nodes[i].localName} ${nodes[i].getAttribute('data-vera-part') ?? ''}> ${values[j]} / ${against[j]}`);
  }));
  return out.slice(0, 5);
};

/** The platform's own switch, which the whole one takes where its look is off: the structure takes the role, so that a page may draw the input. */
const OWN_SWITCH = 'switch' in document.createElement('input');
/** A mark that turns is read at its first frame, and what a transition moves at its end. */
const still = (box) => {
  for (const each of box.getAnimations({ subtree: true }))
    if (each instanceof CSSAnimation) {
      each.pause();
      each.currentTime = 0;
    } else each.finish();
};

for (const { name, states } of demos)
  for (const [what, options, ours] of [
    [`${name}: with no sheet it computes what the whole one does with its look off`, { whole: true, off: true }, {}],
    [`${name}: with ${name}.css linked it computes what the whole one does`, { whole: true }, { css: name }],
  ])
    (name === 'switch' && options.off && OWN_SWITCH ? it.skip : it)(what, async function () {
      this.timeout(60000);
      let values = 0;
      for (const [at, state] of states.entries()) {
        /** One at a time and in one place: an open dialog is centered in the window, and a list stands under its input. */
        const readings = [];
        let last;
        for (const each of [options, ours]) {
          const box = await place(state, each);
          still(box);
          const closed = read(box);
          const words = told(box);
          for (const node of shown(box)) {
            if (node.localName === 'dialog') node.show();
            else if (node.isConnected) node.showPopover();
          }
          /** A viewer is made at the first opening. */
          const link = box.querySelector('[data-vera-lightbox] a');
          if (link !== null) {
            link.click();
            await until(() => box.querySelector('dialog')?.open && [...box.querySelectorAll('dialog img[src]')].every((image) => image.complete && image.naturalWidth > 0), `${ON}: the viewer and its pictures`, 4000);
            await frame();
          }
          await frame();
          still(box);
          readings.push([closed, read(box), words]);
          last = box;
          made.pop().remove();
        }
        for (const k of [0, 1]) expect(apart(readings[1][k], readings[0][k], last), `${ON}: state ${at}, ${k === 0 ? 'closed' : 'open'}`).to.deep.equal([]);
        /** The platform's switch says its own role. */
        if (!options.off) expect(readings[1][2], `${ON}: state ${at}, what it says`).to.deep.equal(readings[0][2]);
        values += readings[0].slice(0, 2).flat(3).length;
      }
      expect(values, `${ON}: CONTROL, ${values} values read`).to.be.above(5000);
    });

it('CONTROL: the comparison sees the look: tabs with it and without it are apart', async () => {
  const [{ states }] = demos.filter(({ name }) => name === 'tabs');
  const [one, other] = [await place(states[0], { whole: true }), await place(states[0])];
  expect(apart(read(one), read(other), one), ON).to.not.deep.equal([]);
});

const TABS = (host = '', panel = '') =>
  `<vera-tabs ${host}><div slot="tabs"><button type="button" value="a">A</button><button type="button" value="b">B</button><button type="button" value="c">C</button></div>` +
  ['a', 'b', 'c'].map((value) => `<section data-value="${value}" ${panel}>${value}</section>`).join('') + '</vera-tabs>';
const DIALOG = (host = '', own = '') => `<vera-dialog ${host}><button slot="trigger">Open</button><dialog aria-label="D" ${own}><button class="in">In</button></dialog></vera-dialog>`;
const COMBOBOX = (own = '') => `<vera-combobox><label>City <input name="city" list="c" ${own}></label><datalist id="c"><option>Oslo</option><option>Paris</option><option>Porto</option></datalist></vera-combobox>`;
const CAROUSEL =
  '<vera-carousel aria-label="C"><ul><li>One</li><li>Two</li><li>Three</li></ul><button type="button" data-vera-part="previous" hidden>P</button><button type="button" data-vera-part="next" hidden>N</button><div data-vera-part="pages"></div></vera-carousel>';
const REFERS = ['aria-activedescendant', 'aria-controls', 'aria-labelledby', 'aria-describedby', 'commandfor'];
/** What a reference points at, by its place in the box, since ids are made: `-1` for one that points at nothing there. */
const pointed = (box, node, name) => `${name}=>${node.getAttribute(name).split(' ').map((id) => [...box.querySelectorAll('*')].findIndex((each) => each.id === id && id !== ''))}`;
/** What a box is, as the reader of the page gets it: roles, states, what points at what, and which one has the focus. */
const told = (box) =>
  [...box.querySelectorAll('*')].map((node) =>
    [node.localName.replace(/^(?:vera|whole)-/, ''), ...['role', 'aria-selected', 'aria-expanded', 'aria-modal', 'aria-label', 'hidden', 'open', 'tabindex'].filter((each) => node.hasAttribute(each)).map((each) => `${each}=${node.getAttribute(each)}`), ...REFERS.filter((each) => node.hasAttribute(each)).map((each) => pointed(box, node, each)), ...(box.getRootNode().activeElement === node ? ['FOCUS'] : [])].join(' '));

it('the same presses and keys give the same events, states and focus', async () => {
  const run = async (whole) => {
    const out = [];
    const heard = [];
    const hear = (box, ...types) => types.forEach((type) => box.addEventListener(type, (event) => heard.push(`${type} ${event.detail?.value ?? ''}`), true));
    const tabs = await place(TABS(), { whole });
    hear(tabs, 'beforetabchange', 'tabchange');
    tabs.querySelector('button').focus();
    for (const key of ['ArrowRight', 'End', 'Home']) {
      await sendKeys({ press: key });
      await frame();
      out.push(told(tabs));
    }
    const dialog = await place(DIALOG(), { whole });
    hear(dialog, 'close', 'cancel');
    dialog.querySelector('button').focus();
    await sendKeys({ press: 'Enter' });
    await until(() => dialog.querySelector('dialog').open, `${ON}: open`, 2000);
    out.push(told(dialog));
    await sendKeys({ press: 'Escape' });
    await until(() => heard.includes('close '), `${ON}: closed`, 2000);
    await frame();
    out.push(told(dialog));
    const combobox = await place(COMBOBOX(), { whole });
    hear(combobox, 'beforecomboboxselect', 'comboboxselect', 'change');
    combobox.querySelector('input').focus();
    await sendKeys({ type: 'P' });
    await until(() => combobox.querySelector('[role="option"]') !== null, `${ON}: rows`, 2000);
    await sendKeys({ press: 'ArrowDown' });
    out.push(told(combobox));
    await sendKeys({ press: 'Enter' });
    await until(() => combobox.querySelector('input').value === 'Paris', `${ON}: chosen`, 2000);
    out.push(told(combobox));
    /** What was typed is told as a change once the field is left. */
    combobox.querySelector('input').blur();
    await frame();
    return [out, heard];
  };
  const [whole, structure] = [await run(true), await run(false)];
  expect(structure, ON).to.deep.equal(whole);
  expect(structure[1].filter((each) => each.startsWith('tabchange')).length, `${ON}: CONTROL, the keys arrived`).to.equal(3);
  const pointers = structure[0].flat().join(' ');
  for (const name of ['aria-controls', 'aria-activedescendant']) expect(pointers, `${ON}: CONTROL, ${name} was read`).to.contain(`${name}=>`);
  expect(structure[0].flat().filter((one) => one.includes('=>-1')), `${ON}: every one points at a node`).to.deep.equal([]);
});

const MENU =
  '<vera-menu><button slot="trigger">File</button><div slot="menu"><button value="new">New</button><vera-menu><button slot="trigger">Share</button><div slot="menu"><button value="mail">By mail</button><button value="link">Copy a link</button></div></vera-menu><button role="menuitemcheckbox" aria-checked="false" value="wrap">Wrap</button></div></vera-menu>';
const BAR = `<vera-menubar aria-label="Main">${MENU}<vera-menu><button slot="trigger">Edit</button><div slot="menu"><button value="undo">Undo</button></div></vera-menu></vera-menubar>`;
/** The words of the triggers whose menus are open, from the outside in. */
const opened = (box) => [...box.querySelectorAll('[slot="menu"]')].filter((menu) => menu.matches(':popover-open')).map((menu) => menu.parentElement.querySelector('[slot="trigger"]').textContent).join('>');
const focused = (box) => box.getRootNode().activeElement?.textContent ?? '';

it('a menu and a bar of menus: the same keys open, go in, come out and choose alike', async function () {
  this.timeout(30000);
  const run = async (whole) => {
    const heard = [];
    const out = [];
    /** The two that `then` waits for: what is open, and what has the focus. */
    const press = async (box, key, open, focus) => {
      await sendKeys({ press: key });
      await until(() => opened(box) === open && focused(box) === focus, () => `${ON}: ${key}: open "${opened(box)}", focus "${focused(box)}"`, 3000);
      out.push(told(box));
    };
    const menu = await place(MENU, { whole });
    menu.addEventListener('menuaction', ({ detail }) => heard.push(`${detail.value} ${detail.checked} ${detail.reason}`));
    menu.querySelector('button').focus();
    await press(menu, 'Enter', 'File', 'New');
    await press(menu, 'ArrowDown', 'File', 'Share');
    await press(menu, 'ArrowRight', 'File>Share', 'By mail');
    await press(menu, 'ArrowLeft', 'File', 'Share');
    await press(menu, 'End', 'File', 'Wrap');
    await sendKeys({ press: 'Space' });
    await until(() => heard.length === 1, `${ON}: chosen`, 3000);
    out.push(told(menu));
    await press(menu, 'Escape', '', 'File');
    const bar = await place(BAR, { whole });
    bar.addEventListener('menuaction', ({ detail }) => heard.push(`${detail.value} ${detail.checked} ${detail.reason}`));
    bar.querySelector('[slot="trigger"]').focus();
    await press(bar, 'ArrowRight', '', 'Edit');
    await press(bar, 'ArrowDown', 'Edit', 'Undo');
    await press(bar, 'ArrowLeft', 'File', 'File');
    await press(bar, 'ArrowRight', 'Edit', 'Edit');
    await press(bar, 'ArrowDown', 'Edit', 'Undo');
    await sendKeys({ press: 'Enter' });
    await until(() => heard.length === 2 && opened(bar) === '', () => `${ON}: chosen in the bar, heard ${heard}`, 3000);
    return [out, heard];
  };
  const [whole, structure] = [await run(true), await run(false)];
  expect(structure, ON).to.deep.equal(whole);
  expect(structure[1], `${ON}: CONTROL, what was chosen`).to.deep.equal(['wrap true keyboard', 'undo null keyboard']);
  expect(structure[0].flat().join(' '), `${ON}: CONTROL, the roles are read`).to.contain('role=menuitemcheckbox');
});

it('with no look a menu is under its trigger, a submenu beside its item, and an item that is hidden is not shown', async function () {
  if (!CSS.supports('position-anchor', '--one')) return this.skip();
  const box = await place(MENU.replace('<button value="new">', '<button value="old" hidden>Old</button><button value="new">'));
  const [trigger, inner] = box.querySelectorAll('[slot="trigger"]');
  const [menu, sub] = box.querySelectorAll('[slot="menu"]');
  trigger.click();
  await until(() => opened(box) === 'File', `${ON}: open`, 2000);
  const [from, at] = [trigger.getBoundingClientRect(), menu.getBoundingClientRect()];
  expect([at.top - from.bottom, at.left - from.left], `${ON}: 4 px under it, at its start`).to.deep.equal([4, 0]);
  expect(getComputedStyle(menu).paddingTop, `${ON}: CONTROL, not our look`).not.to.equal('4px');
  expect(box.querySelector('[hidden]').getBoundingClientRect().width, `${ON}: hidden`).to.equal(0);
  inner.click();
  await until(() => opened(box) === 'File>Share', `${ON}: the submenu`, 2000);
  expect(Math.abs(sub.getBoundingClientRect().left - inner.getBoundingClientRect().right - 2), `${ON}: beside its item`).to.be.below(1);
  expect(Math.abs(sub.getBoundingClientRect().top - inner.getBoundingClientRect().top), `${ON}: its top level with it`).to.be.below(1);
  return undefined;
});

it('a radio group, a checkbox and a field: the same presses and keys give the same events, states and messages', async function () {
  this.timeout(30000);
  const run = async (whole) => {
    const heard = [];
    const hear = (box, ...types) => types.forEach((type) => box.addEventListener(type, ({ target }) => heard.push(`${type} ${target.value} ${target.checked}`), true));
    const out = [];
    const group = await place('<vera-radio-group deselect><fieldset><legend>Size</legend><label><input type="radio" name="s" value="s"> S</label><label><input type="radio" name="s" value="m" checked> M</label><label><input type="radio" name="s" value="l"> L</label></fieldset></vera-radio-group>', { whole });
    hear(group, 'input', 'change');
    const chosen = () => group.querySelector(':checked')?.value ?? '';
    group.querySelector('[value="m"]').focus();
    for (const [key, to] of [['ArrowRight', 'l'], ['ArrowRight', 's'], ['End', 'l'], ['Space', '']]) {
      await sendKeys({ press: key });
      await until(() => chosen() === to, () => `${ON}: ${key}: "${chosen()}", not "${to}"`, 2000);
      out.push(told(group));
    }
    const check = await place('<vera-checkbox indeterminate><label><input type="checkbox" name="all" value="all"> All</label></vera-checkbox>', { whole });
    hear(check, 'input', 'change');
    const box = check.querySelector('input');
    expect(box.indeterminate, `${ON}: mixed at first`).to.equal(true);
    box.focus();
    await sendKeys({ press: 'Space' });
    await until(() => box.checked && !box.indeterminate, `${ON}: checked`, 2000);
    out.push(told(check), [check.firstElementChild.hasAttribute('indeterminate')]);
    const field = await place('<form><vera-field><label>Mail</label><input type="email" required><small data-vera-part="hint">For work.</small><small data-vera-part="error" data-when="valueMissing">Write one.</small><small data-vera-part="error" data-when="typeMismatch">Not one.</small></vera-field><button>Send</button></form>', { whole });
    field.querySelector('form').addEventListener('submit', (event) => event.preventDefault());
    const shows = () => [...field.querySelectorAll('[data-vera-part="error"]')].filter((node) => node.getClientRects().length > 0).map((node) => node.textContent).join();
    out.push([shows()]);
    field.querySelector('button').click();
    await until(() => shows() === 'Write one.', () => `${ON}: refused, "${shows()}"`, 2000);
    out.push(told(field));
    field.querySelector('input').focus();
    await sendKeys({ type: 'x' });
    await until(() => shows() === 'Not one.', () => `${ON}: another message, "${shows()}"`, 2000);
    out.push(told(field));
    return [out, heard];
  };
  const [whole, structure] = [await run(true), await run(false)];
  expect(structure, ON).to.deep.equal(whole);
  expect(structure[1].filter((each) => each.startsWith('change')).length, `${ON}: CONTROL, five changes`).to.equal(5);
});

it('a listbox, a calendar, a date picker and a toast: the same presses and keys give the same events, states and focus', async function () {
  this.timeout(30000);
  const run = async (whole) => {
    const heard = [];
    const hear = (box, ...types) => types.forEach((type) => box.addEventListener(type, ({ target, detail }) => heard.push(`${type} ${target.value ?? detail?.reason ?? ''}`), true));
    const out = [];
    const list = await place('<vera-listbox aria-label="To"><ul><li><label><input type="checkbox" value="Ann" checked> Ann</label></li><li><label><input type="checkbox" value="Ben"> Ben</label></li></ul></vera-listbox>', { whole });
    hear(list, 'input', 'change');
    list.querySelector('[role="option"]').focus();
    await sendKeys({ press: 'ArrowDown' });
    await until(() => focused(list).trim() === 'Ben', () => `${ON}: on "${focused(list)}"`, 2000);
    await sendKeys({ press: 'Space' });
    await until(() => list.querySelector('[value="Ben"]').checked, `${ON}: Ben is chosen`, 2000);
    out.push(told(list));
    const calendar = await place('<vera-calendar aria-label="Day" value="2026-12-16"></vera-calendar>', { whole });
    hear(calendar, 'beforecalendarselect', 'input', 'change');
    calendar.querySelector('[data-date="2026-12-16"]').focus();
    await sendKeys({ press: 'ArrowRight' });
    await until(() => focused(calendar) === '17', () => `${ON}: on "${focused(calendar)}"`, 2000);
    await sendKeys({ press: 'Enter' });
    await until(() => calendar.firstElementChild.value === '2026-12-17', `${ON}: the 17th is chosen`, 2000);
    await frame();
    out.push(told(calendar));
    const picker = await place('<vera-date-picker><label>Day <input type="date" value="2026-12-16"></label></vera-date-picker>', { whole });
    hear(picker, 'input', 'change');
    const popup = () => picker.querySelector('[data-vera-date-picker="popup"]');
    picker.querySelector('[data-vera-date-picker="trigger"]').click();
    await until(() => popup().matches(':popover-open') && focused(picker) === '16', () => `${ON}: open, on "${focused(picker)}"`, 3000);
    out.push(told(picker));
    await sendKeys({ press: 'ArrowRight' });
    await until(() => focused(picker) === '17', () => `${ON}: on "${focused(picker)}"`, 2000);
    await sendKeys({ press: 'Enter' });
    await until(() => !popup().matches(':popover-open') && picker.querySelector('input').value === '2026-12-17', `${ON}: chosen, and closed`, 3000);
    await frame();
    out.push(told(picker));
    const toast = await place('<vera-toast duration="none"><div><span data-vera-part="message">Saved</span><button type="button" data-vera-part="close" aria-label="Close">x</button></div></vera-toast>', { whole });
    hear(toast, 'beforetoastclose', 'toastclose');
    out.push(told(toast));
    const message = toast.querySelector('[data-vera-part="message"]');
    expect(message.getClientRects().length, `${ON}: CONTROL, the toast is shown`).to.equal(1);
    toast.querySelector('[data-vera-part="close"]').click();
    await until(() => message.getClientRects().length === 0 && heard.some((each) => each.startsWith('toastclose')), () => `${ON}: closed, heard ${heard}`, 3000);
    return [out, heard];
  };
  const [whole, structure] = [await run(true), await run(false)];
  expect(structure, ON).to.deep.equal(whole);
  expect(structure[1].filter((each) => each.startsWith('change')), `${ON}: CONTROL, what was chosen`).to.deep.equal(['change Ben', 'change 2026-12-17', 'change 2026-12-17']);
});

it('with no look a calendar opens under its input, a toast stands in its corner, a note is under its day, and a row keeps its control hidden', async () => {
  const picker = await place('<vera-date-picker><label>Day <input type="date" value="2026-12-16"></label></vera-date-picker>');
  const popup = picker.querySelector('[data-vera-date-picker="popup"]');
  picker.querySelector('[data-vera-date-picker="trigger"]').click();
  await until(() => popup.matches(':popover-open') && popup.querySelector('td[data-date]') !== null, `${ON}: open`, 3000);
  if (CSS.supports('position-anchor', '--one')) {
    const [under, input] = [popup.getBoundingClientRect(), picker.querySelector('input').getBoundingClientRect()];
    expect(Math.abs(under.top - input.bottom - 4), `${ON}: 4 px under it, from ${input.bottom} to ${under.top}`).to.be.below(1);
    expect(Math.abs(under.left - input.left), `${ON}: at its start`).to.be.below(1);
  }
  expect(getComputedStyle(popup).paddingTop, `${ON}: CONTROL, not our look`).not.to.equal('12px');
  popup.hidePopover();
  const toast = (await place('<vera-toast duration="none"><div>Saved</div></vera-toast>')).firstElementChild;
  await until(() => toast.matches(':popover-open'), `${ON}: the stack is shown`, 2000);
  const corner = toast.getBoundingClientRect();
  const { clientWidth, clientHeight } = document.documentElement;
  expect([Math.round(clientWidth - corner.right), Math.round(clientHeight - corner.bottom)], `${ON}: 1rem from both edges`).to.deep.equal([16, 16]);
  const calendar = (await place('<vera-calendar aria-label="Day" value="2026-12-16"></vera-calendar>')).firstElementChild;
  calendar.note = (date) => (date === '2026-12-16' ? { text: '2', label: '2 posts' } : null);
  const day = () => calendar.querySelector('[data-date="2026-12-16"]');
  await until(() => day().getAttribute('data-note') === '2', `${ON}: the note`, 2000);
  const note = getComputedStyle(day(), '::after');
  expect([note.content, note.display], `${ON}: its text on a line of its own`).to.deep.equal(['"2"', 'block']);
  const list = await place('<style>input { display: block }</style><vera-listbox aria-label="To"><ul><li><label><input type="checkbox" value="Ann"> Ann</label></li></ul></vera-listbox>');
  expect(list.querySelector('[role="option"] input').getClientRects().length, `${ON}: hidden, over a rule of the page`).to.equal(0);
});

it('another tab chosen starts no animation with no look; the whole one slides its line', async function () {
  if (!CSS.supports('position-anchor', '--one')) return this.skip();
  const choose = async (whole) => {
    const box = await place('<vera-tabs><div slot="tabs"><button type="button" value="a">One</button><button type="button" value="b">Two</button></div><section data-value="a">a</section><section data-value="b" hidden>b</section></vera-tabs>', { whole });
    const list = box.querySelector('[slot="tabs"]');
    const second = list.children[1];
    second.click();
    const slides = await ever(() => list.getAnimations({ subtree: true }).length > 0, 400);
    expect(second.getAttribute('aria-selected'), `${ON}: the second is chosen`).to.equal('true');
    return slides;
  };
  expect(await choose(true), `${ON}: CONTROL, the whole one`).to.equal(true);
  expect(await choose(false), ON).to.equal(false);
  return undefined;
});

it('a carousel and a lightbox: the same presses and keys give the same events and the same place', async function () {
  this.timeout(30000);
  const run = async (whole) => {
    const heard = [];
    const hear = (box, type) => box.addEventListener(type, (event) => heard.push(`${type} ${event.detail?.index}`), true);
    const carousel = await place(CAROUSEL, { whole });
    hear(carousel, 'carouselchange');
    const at = () => [...carousel.querySelectorAll('[data-vera-part="page"]')].findIndex((page) => page.getAttribute('aria-current') === 'true');
    const places = [at()];
    for (const [part, to] of [['next', 1], ['next', 2], ['previous', 1]]) {
      carousel.querySelector(`[data-vera-part="${part}"]`).click();
      await until(() => at() === to && heard.length === places.length, () => `${ON}: ${part} to ${to}, at ${at()}, heard ${heard}`, 4000);
      places.push(at());
    }
    const lightbox = await place(demos.find(({ name }) => name === 'lightbox').states[0], { whole });
    hear(lightbox, 'lightboxchange');
    const count = () => lightbox.querySelector('[data-vera-part="count"]')?.textContent;
    lightbox.querySelector('a').focus();
    await sendKeys({ press: 'Enter' });
    await until(() => count() === '1 of 3', `${ON}: open`, 4000);
    await sendKeys({ press: 'ArrowRight' });
    await until(() => count() === '2 of 3' && heard.includes('lightboxchange 1'), () => `${ON}: the next picture, ${count()}, heard ${heard}`, 4000);
    await sendKeys({ press: 'Escape' });
    await until(() => lightbox.querySelector('dialog').open === false, `${ON}: closed`, 2000);
    const links = [...lightbox.querySelectorAll('[data-vera-lightbox] a')];
    await until(() => links.includes(lightbox.getRootNode().activeElement), `${ON}: the focus back on a link`, 2000);
    return [places, heard, links.indexOf(lightbox.getRootNode().activeElement)];
  };
  const [whole, structure] = [await run(true), await run(false)];
  expect(structure, ON).to.deep.equal(whole);
  expect(structure[0], `${ON}: CONTROL, it moved`).to.deep.equal([0, 1, 2, 1]);
  expect(structure[2], `${ON}: CONTROL, on the picture last seen`).to.equal(1);
});

/** Where a part stands is not in its computed style alone: what places it can be a rule of its parent that was left in the look. */
it('with no look a pending mark is over its button, and the bar of a lightbox is in the window and takes a press', async () => {
  const pending = await place('<p style="margin:0;height:180px"></p><vera-button pending><button type="button">Save</button></vera-button>');
  const button = pending.querySelector('button').getBoundingClientRect(), mark = pending.querySelector('[data-vera-part="pending"]').getBoundingClientRect();
  expect(mark.width, `${ON}: CONTROL, a mark is drawn`).to.be.above(0);
  expect(Math.abs(mark.top + mark.bottom - button.top - button.bottom) / 2, `${ON}: from middle to middle, down`).to.be.below(2);
  expect(Math.abs(mark.left + mark.right - button.left - button.right) / 2, `${ON}: and across`).to.be.below(2);
  const lightbox = await place(demos.find(({ name }) => name === 'lightbox').states[0]);
  lightbox.querySelector('a').click();
  await until(() => lightbox.querySelector('dialog')?.open, `${ON}: open`, 4000);
  const next = lightbox.querySelector('[data-vera-part="next"]');
  const box = next.getBoundingClientRect();
  expect(box.width > 0 && box.top >= 0 && box.bottom <= innerHeight, `${ON}: from ${box.top} to ${box.bottom} of ${innerHeight}`).to.equal(true);
  expect(next.getRootNode().elementFromPoint((box.left + box.right) / 2, (box.top + box.bottom) / 2) === next, `${ON}: a press meets it`).to.equal(true);
});

/** Markup in the document, where the page's directives are. */
const page = async (markup) => {
  const box = document.body.appendChild(document.createElement('div'));
  made.push(box);
  box.innerHTML = markup;
  await frame();
  await frame();
  return box;
};

it('a directive on what the element declares: the state changes the tab, the tab changes the state, and neither runs on', async () => {
  const box = await page(`<div data-vd-state="{ tab: 'b', seen: 0 }">${TABS('data-vd-bind-value="tab" data-vd-on-tabchange="{ tab: $value, seen: seen + 1 }"')}<button class="out" data-vd-on-click="{ tab: 'c' }">c</button><i data-vd-text="tab"></i><u data-vd-text="seen"></u></div>`);
  const chosen = () => box.querySelector('[aria-selected="true"]').value;
  const now = () => [chosen(), box.querySelector('i').textContent, box.querySelector('u').textContent];
  await until(() => chosen() === 'b', () => `${ON}: the state's own at the start, ${now()}`, 2000);
  box.querySelector('.out').click();
  await until(() => chosen() === 'c', () => `${ON}: the state changes the tab, ${now()}`, 2000);
  expect(now(), `${ON}: a written value says no change`).to.deep.equal(['c', 'c', '0']);
  box.querySelector('[role="tab"][value="a"]').click();
  await until(() => box.querySelector('i').textContent === 'a', () => `${ON}: the tab changes the state, ${now()}`, 2000);
  await frame();
  expect(now(), `${ON}: once`).to.deep.equal(['a', 'a', '1']);
});

it("a directive on an attribute the element writes: at the next choice the element's own is back", async () => {
  const box = await page(`<div data-vd-state="{ lie: 'true' }">${TABS().replace('value="c"', 'value="c" data-vd-bind-aria-selected="lie"')}</div>`);
  const selected = () => [...box.querySelectorAll('[role="tab"]')].filter((tab) => tab.getAttribute('aria-selected') === 'true').map(({ value }) => value).join();
  await until(() => selected() === 'a,c', () => `${ON}: CONTROL, the directive's word is there, ${selected()}`, 2000);
  box.querySelector('[role="tab"][value="b"]').click();
  await until(() => selected() === 'b', () => `${ON}: ${selected()}`, 2000);
});

it("the combobox's input is bound as any input: the state writes it, a choice changes the state once", async () => {
  const box = await page(`<div data-vd-state="{ city: 'Oslo', n: 0 }">${COMBOBOX('data-vd-bind-value="city" data-vd-on-input="{ city: $value, n: n + 1 }"')}<button class="out" data-vd-on-click="{ city: '' }">x</button><i data-vd-text="city"></i><u data-vd-text="n"></u></div>`);
  const input = box.querySelector('input');
  await until(() => input.value === 'Oslo', `${ON}: the state's own`, 2000);
  box.querySelector('.out').click();
  await until(() => input.value === '', `${ON}: emptied by the state`, 2000);
  input.focus();
  await sendKeys({ press: 'ArrowDown' });
  await until(() => box.querySelector('[data-vera-part="list"]:popover-open') !== null, `${ON}: open`, 2000);
  await sendKeys({ press: 'ArrowDown' });
  const row = box.querySelector('[role="option"][aria-selected="true"]').textContent;
  await sendKeys({ press: 'Enter' });
  await until(() => box.querySelector('i').textContent === row, () => `${ON}: ${row}, not ${box.querySelector('i').textContent}`, 2000);
  await frame();
  expect([input.value, box.querySelector('u').textContent], ON).to.deep.equal([row, '1']);
});

it('taken out and put back, a tab set with directives has one of each: one press is one change', async () => {
  const box = await page(`<div data-vd-state="{ n: 0 }"><div class="place">${TABS('data-vd-on-tabchange="{ n: n + 1 }"')}</div><u data-vd-text="n"></u></div>`);
  const host = box.querySelector('vera-tabs');
  for (let i = 0; i < 3; i++) {
    host.remove();
    await frame();
    box.querySelector('.place').append(host);
    await frame();
  }
  host.querySelector('[role="tab"][value="b"]').click();
  await until(() => box.querySelector('u').textContent !== '0', `${ON}: heard`, 2000);
  await frame();
  expect(box.querySelector('u').textContent, ON).to.equal('1');
});

/** The lowest opacity an element has over the next `ms`, by its own effect or its filter. */
const faintest = async (node, ms) => {
  let least = 1;
  const read = () => {
    const { opacity, filter } = getComputedStyle(node);
    least = Math.min(least, Number(opacity), Number(/opacity\(([\d.]+)\)/.exec(filter)?.[1] ?? 1));
    return false;
  };
  await ever(read, ms);
  return least;
};
/** With no `when`: a gate's change is a transition, and none begins in what was not displayed. */
const FADE = 'data-vd-motion="{ keyframes: { opacity: \'0, 1\' }, play: 0.3 }"';

it('motion on a panel plays each time it is shown', async () => {
  const box = await page(TABS('', FADE));
  const tab = (value) => box.querySelector(`[role="tab"][value="${value}"]`);
  const panel = (value) => box.querySelector(`section[data-value="${value}"]`);
  for (const value of ['b', 'c', 'b']) {
    tab(value).click();
    const least = await faintest(panel(value), 200);
    expect(least, `${ON}: ${value} fades in, from ${least}`).to.be.below(0.9);
    await until(() => Number(/opacity\(([\d.]+)\)/.exec(getComputedStyle(panel(value)).filter)?.[1] ?? 1) > 0.99, `${ON}: ${value} is there at the end`, 2000);
  }
});

it('motion on a dialog plays at each opening; it closes at once, and the focus goes back as it closes', async () => {
  const box = await page(DIALOG('', FADE));
  const [opener, dialog] = [box.querySelector('[slot="trigger"]'), box.querySelector('dialog')];
  for (const time of ['first', 'second']) {
    opener.focus();
    opener.click();
    await until(() => dialog.open, `${ON}: open`, 2000);
    const least = await faintest(dialog, 200);
    expect(least, `${ON}: the ${time} time it fades in, from ${least}`).to.be.below(0.9);
    await sendKeys({ press: 'Escape' });
    await until(() => !dialog.open, `${ON}: closed`, 2000);
    expect([document.activeElement === opener, getComputedStyle(dialog).display], ON).to.deep.equal([true, 'none']);
    /** The observer has to say that it is gone before it can come again. */
    await until(() => !dialog.hasAttribute('data-vm-on'), `${ON}: motion heard that it closed`, 2000);
  }
});

/** Whether the engine keeps a closing dialog on the screen: it moves `display`, and knows `overlay`, which holds it in the top layer. */
const KEEPS = CSS.supports('transition-behavior', 'allow-discrete') && CSS.supports('overlay', 'auto');

it('a drawer that a page fades stays at its edge while it does', async () => {
  const sheet = document.head.appendChild(document.createElement('style'));
  made.push(sheet);
  sheet.textContent = '.out { transition: opacity .3s, display .3s allow-discrete, overlay .3s allow-discrete } .out:not([open]) { opacity: 0 }';
  const box = await page(DIALOG('placement="end" placement-narrow="end"', 'class="out"'));
  const dialog = box.querySelector('dialog');
  dialog.showModal();
  await until(() => Number(getComputedStyle(dialog).opacity) === 1, `${ON}: open`, 2000);
  const { left, right } = dialog.getBoundingClientRect();
  expect(right, `${ON}: CONTROL, at its edge`).to.be.closeTo(document.documentElement.clientWidth, 1);
  dialog.close();
  await frame();
  const { display, translate } = getComputedStyle(dialog);
  expect([display, translate], `${ON}: as it closes`).to.deep.equal([KEEPS ? 'block' : 'none', 'none']);
  if (KEEPS) expect(dialog.getBoundingClientRect().left, ON).to.be.closeTo(left, 1);
});

for (const dir of ['ltr', 'rtl'])
  it(`the whole dialog with its look off, ${dir}: a drawer that a page fades does not slide, and one with its look does`, async () => {
    const sheet = document.head.appendChild(document.createElement('style'));
    made.push(sheet);
    sheet.textContent = '.out { transition: opacity .3s, display .3s allow-discrete, overlay .3s allow-discrete } .out:not([open]) { opacity: 0 }';
    const closing = async (host, own) => {
      const box = await page(DIALOG(`placement="end" placement-narrow="end" dir="${dir}" ${host}`, own).replaceAll('vera-dialog', 'whole-dialog'));
      const dialog = box.querySelector('dialog');
      dialog.showModal();
      await until(() => Number(getComputedStyle(dialog).opacity) === 1 && getComputedStyle(dialog).translate === 'none', `${ON}: open`, 2000);
      const { left, right } = dialog.getBoundingClientRect();
      const edge = dir === 'ltr' ? right - document.documentElement.clientWidth : left;
      expect(Math.abs(edge), `${ON}: CONTROL, at its edge`).to.be.below(1);
      dialog.close();
      await frame();
      const { display, translate } = getComputedStyle(dialog);
      return { display, translate, moved: dialog.getBoundingClientRect().left - left };
    };
    const off = await closing('data-vera-look="none"', 'class="out"');
    expect([off.display, off.translate], `${ON}: as it closes`).to.deep.equal([KEEPS ? 'block' : 'none', 'none']);
    if (KEEPS) expect(off.moved, ON).to.be.closeTo(0, 1);
    expect((await closing('', '')).translate, `${ON}: CONTROL, with its look it goes off its edge`).not.to.equal('none');
  });

it("a page's own sheet can keep a closing dialog on the screen while it fades, where the engine can move display", async () => {
  const sheet = document.head.appendChild(document.createElement('style'));
  made.push(sheet);
  sheet.textContent = '.out { transition: opacity .3s, display .3s allow-discrete, overlay .3s allow-discrete } .out:not([open]) { opacity: 0 }';
  const box = await page(DIALOG('', 'class="out"'));
  const dialog = box.querySelector('dialog');
  dialog.showModal();
  await frame();
  await frame();
  dialog.close();
  await frame();
  const { display } = getComputedStyle(dialog);
  await until(() => getComputedStyle(dialog).display === 'none', `${ON}: gone at the end`, 2000);
  expect(display, `${ON}: while it fades`).to.equal(KEEPS ? 'block' : 'none');
});

it("a list that opens growing ends at its input's width", async () => {
  const sheet = document.head.appendChild(document.createElement('style'));
  made.push(sheet);
  sheet.textContent = '@keyframes grows { from { scale: .5 } } [data-vera-combobox="list"]:popover-open { animation: grows 10s } vera-combobox input { inline-size: 300px; box-sizing: border-box }';
  const box = await page(COMBOBOX());
  const input = box.querySelector('input');
  input.focus();
  await sendKeys({ press: 'ArrowDown' });
  const list = () => box.querySelector('[data-vera-part="list"]:popover-open');
  await until(() => list() !== null, `${ON}: open`, 2000);
  const width = () => list().getBoundingClientRect().width;
  const [grows] = list().getAnimations();
  grows.pause();
  grows.currentTime = 0;
  await frame();
  await frame();
  expect(width(), `${ON}: CONTROL, it grows`).to.be.below(290);
  grows.finish();
  await frame();
  await frame();
  expect(width(), ON).to.be.closeTo(input.getBoundingClientRect().width, 1);
});
