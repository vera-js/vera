/**
 * **A page's reset, in a layer named before `vera`, changes no popup of ours**: every dialog and popover of the components page, open, read before and
 * after one like Tailwind 4's, the order of the layers stated and not. The engine's own rules lose to it, so a box that leaned on one (a dialog's `margin: auto`, a popover's
 * border) would move or change. An older reset, in no layer, does win over ours, as
 * any rule of the page's there. Read from the page, so a new component is held by its own plate.
 */
import { expect } from '@esm-bundle/chai';
import { ON } from './engine.js';
import { frames, until } from './until.js';

const RULES =
  '*,::before,::after,::backdrop{box-sizing:border-box;margin:0;padding:0;border:0 solid}h1,h2,h3,h4,h5,h6{font-size:inherit;font-weight:inherit}' +
  'ol,ul,menu{list-style:none}button,input,select,textarea{font:inherit;letter-spacing:inherit;color:inherit;border-radius:0;background-color:transparent;opacity:1}';
/** The order names the page's own layer too, `page`: one it left out would come after `vera`, and the page's own look over ours. */
const RESETS = { 'in a layer, the order stated': `@layer base,page,vera;@layer base{${RULES}}`, 'in a layer': `@layer base{${RULES}}`, 'in no layer': '*{margin:0;padding:0}' };

/** On each axis, where a dialog lies in the window: in the middle, at an edge, or so far from the start. Not its margins: they change with what is written in it. */
const lies = (from, to, room) => (Math.abs(from - (room - to)) <= 2 ? 'middle' : from < 1 ? 'start' : room - to < 1 ? 'end' : String(Math.round(from)));
/** What the author wrote in a popup, a preset's button among it, has the page's margins, reset or not. */
const AUTHORS = ['title', 'description', 'preset'];

/** With the look off a page's own padding and border are what it asked for: only where the box is stays ours. */
const PLACE = ['position', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left'];
const LOOK = [
  ...PLACE,
  ...['top', 'right', 'bottom', 'left'].flatMap((side) => [`padding-${side}`, `border-${side}-width`, `border-${side}-color`]),
  ...['background-color', 'color', 'border-top-left-radius', 'max-width', 'max-height', 'list-style-type', 'font-size', 'font-weight'],
];

/**
 * What each part's properties are now. Outside the loop over the popups and handed all it reads: made in the loop, two runs of about thirty in WebKit found the
 * date picker's popover read as a dialog, and more parts after a reset than before it: there a function made in the loop can be handed a variable of another turn.
 */
const read = (win, parts, bare, box) =>
  parts.map((el, i) =>
    (bare ? (i === 0 ? PLACE : []) : LOOK).map((name) => {
      /** Only an item has a marker: a list's own value is seen through its rows. */
      if (name === 'list-style-type' && el.localName !== 'li') return '';
      if (!box || i > 0 || !name.startsWith('margin-')) return win.getComputedStyle(el).getPropertyValue(name);
      const { left, right, top, bottom } = el.getBoundingClientRect();
      return /top|bottom/.test(name) ? lies(top, bottom, win.innerHeight) : lies(left, right, win.document.documentElement.clientWidth);
    }),
  );

/** What a reset changed, in words. Outside the loop for the same reason: made in it, it found no `before` for a part, two lines after both were seen to hold as many. */
const changed = (before, now, names, parts, label, where) =>
  now.flatMap((values, i) => values.flatMap((value, k) => (value === before[i][k] ? [] : [`${label} ${parts[i]} ${where}: ${names[k]} ${before[i][k]} -> ${value}`])));

/** Whose popups there are to open: the `div` is a popover of an attribute's own; the other components make theirs as they open it. */
const OPENED = ['div', 'vera-command-palette', 'vera-date-picker', 'vera-dialog', 'vera-file-browser', 'vera-menu', 'vera-notification-center', 'vera-time-picker'];

let frame;
afterEach(() => frame?.remove());

it('every dialog and popover of the components page, open, is as it was before a page\'s reset in a layer before ours (CONTROL: a plain dialog is not, and under one in no layer ours are not)', async function () {
  this.timeout(60000);
  frame = document.createElement('iframe');
  frame.style.cssText = 'width:900px;height:700px';
  frame.src = '/examples/components/index.html';
  document.body.append(frame);
  await new Promise((resolve) => (frame.onload = resolve));
  const { contentDocument: doc, contentWindow: win } = frame;
  const tags = [...doc.querySelectorAll('section.plate:not([data-kind="attribute"])')].map((plate) => `vera-${plate.id}`);
  expect(tags.length > 50, 'CONTROL: the page has its plates').to.equal(true);
  /** Every element around a popup: one read before its element served it has no look yet. */
  const hosts = () => [...new Set([...doc.querySelectorAll('dialog, [popover]')].flatMap((popup) => [...ancestorsOf(popup)].map((el) => el.localName).filter((name) => name.startsWith('vera-'))))];
  await until(() => hosts().every((name) => win.customElements.get(name)), () => `the page is defined, but ${hosts().filter((name) => !win.customElements.get(name))}`, 15000);
  /** The page asks for its components all at once, so which has made its popup by now is the network's to say: all of them are waited for. */
  await until(() => win.components !== undefined, 'the page began to load its components', 15000);
  await win.components;
  const without = () => OPENED.filter((name) => name !== 'div' && ![...doc.querySelectorAll('dialog, [popover]')].some((popup) => hostOf(popup)?.localName === name));
  await until(() => without().length === 0, () => `every popup is made, but of ${without()}`, 15000);

  const still = doc.head.appendChild(doc.createElement('style'));
  /** And no smooth scroll, so that the scroll to the top below is there at once. */
  still.textContent = '*,::before,::after,::backdrop{transition:none!important;animation:none!important;scroll-behavior:auto!important}';
  /** A reset restyles all there is: with every plate left in, this row took a minute in WebKit, and the keys of the files beside it came late. */
  for (const plate of doc.querySelectorAll('section.plate')) if (plate.querySelector('dialog, [popover]') === null) plate.remove();
  const plain = doc.body.appendChild(doc.createElement('dialog'));
  plain.id = 'plain';
  plain.textContent = 'Plain';

  const changes = [];
  const seen = new Set();
  /** Of the plates left, only the popup's own is shown while it is read: what is hidden has no look to work out again. In WebKit 19 seconds became 7, and a slower machine had run into the minute. */
  const plates = [...doc.querySelectorAll('section.plate')];
  const alone = (popup) => {
    const own = popup.closest('section.plate');
    for (const plate of plates) plate.style.display = plate === own ? '' : 'none';
  };
  const nameOf = (el) => el.getAttribute('data-vera-part') ?? el.getAttribute('role') ?? el.getAttribute('slot') ?? el.localName;
  for (const popup of doc.querySelectorAll('dialog, [popover]')) {
    const host = hostOf(popup) ?? popup;
    /** A popover that asks for nothing of ours has the page's look. */
    if (host === popup && popup !== plain && !popup.getAttributeNames().some((name) => name.startsWith('data-vera-'))) continue;
    const open = () => (popup.localName === 'dialog' ? popup.open : popup.matches(':popover-open'));
    /** A manual one is opened by its component, which writes its place on it. Opened from here it would be a state that nobody sees. */
    if (open() || popup.getAttribute('popover') === 'manual') continue;
    alone(popup);
    try {
      if (popup.localName === 'dialog') popup.showModal();
      else popup.showPopover();
    } catch {
      continue;
    }
    if (!open()) continue;
    /** Some components mark and place their parts as they open: from an observer, or once `toggle` comes. */
    await frames(2);
    if (popup !== plain) seen.add(host.localName);
    const bare = popup.closest('[data-vera-look="none"]') !== null;
    /** The popup, and what the component drew or marked in it. */
    const parts = [popup, ...[...popup.querySelectorAll('[data-vera-part],[role]')].filter((el) => !AUTHORS.includes(el.getAttribute('data-vera-part')))];
    const box = popup.localName === 'dialog';
    /**
     * At the top of the page: a reset makes it shorter, and where it was scrolled near its end WebKit moves the scroll back but reads a fixed box where it was
     * until the next frame, as many pixels off.
     */
    win.scrollTo(0, 0);
    const before = read(win, parts, bare, box);
    const label = popup === plain ? 'plain' : host === popup ? `${host.localName}#${popup.id || popup.closest('section.plate')?.id}` : host.localName;
    for (const [where, css] of Object.entries(RESETS)) {
      const reset = doc.head.insertBefore(doc.createElement('style'), doc.head.firstChild);
      reset.textContent = css;
      const now = read(win, parts, bare, box);
      reset.remove();
      const names = bare ? PLACE : LOOK;
      expect([before.length, now.length], `${ON}: the parts of ${label}, before and after`).to.deep.equal([parts.length, parts.length]);
      changes.push(...changed(before, now, names, parts.map(nameOf), `${label}${bare ? ' (look none)' : ''}`, where));
    }
    if (popup.localName === 'dialog') popup.close();
    else if (open()) popup.hidePopover();
  }
  const unlayered = (change) => change.includes(' in no layer: ');
  const ours = [...new Set(changes.filter((change) => !change.startsWith('plain') && !unlayered(change)))];
  expect(changes.some((change) => change.startsWith('vera-dialog dialog in no layer: margin-top middle -> start')), `${ON}: CONTROL, in no layer it wins over ours, ${changes.filter(unlayered).slice(0, 5)}`).to.equal(true);
  expect(changes.some((change) => change.startsWith('plain dialog in no layer: margin-top middle -> start')), `${ON}: CONTROL, a plain one changes, not ${changes.filter((change) => change.startsWith('plain'))}`).to.equal(true);
  expect([...seen].sort(), `${ON}: CONTROL, opened`).to.deep.equal(OPENED);
  expect(ours, ON).to.deep.equal([]);
});

function* ancestorsOf(el) {
  for (let at = el.parentElement; at !== null; at = at.parentElement) yield at;
}
const hostOf = (popup) => [...ancestorsOf(popup)].find((el) => el.localName.startsWith('vera-'));
