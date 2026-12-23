/**
 * **A page's reset changes no popup of ours**: every dialog and popover of the components page, open, read before and after a reset like Tailwind 4's
 * (in a layer) and an older one (in none). The engine's own rules lose to both, so a box that leaned on one (a dialog's `margin: auto`, a popover's
 * border) would move or change. Read from the page, so a new component is held by its own plate.
 */
import { expect } from '@esm-bundle/chai';
import { ON } from './engine.js';
import { until } from './until.js';

const RULES =
  '*,::before,::after,::backdrop{box-sizing:border-box;margin:0;padding:0;border:0 solid}h1,h2,h3,h4,h5,h6{font-size:inherit;font-weight:inherit}' +
  'ol,ul,menu{list-style:none}button,input,select,textarea{font:inherit;letter-spacing:inherit;color:inherit;border-radius:0;background-color:transparent;opacity:1}';
const RESETS = { 'in a layer': `@layer base{${RULES}}`, 'in no layer': '*{margin:0;padding:0}' };

/** With the look off a page's own padding and border are what it asked for: only where the box is stays ours. */
const PLACE = ['position', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left'];
const LOOK = [
  ...PLACE,
  ...['top', 'right', 'bottom', 'left'].flatMap((side) => [`padding-${side}`, `border-${side}-width`, `border-${side}-color`]),
  ...['background-color', 'color', 'border-top-left-radius', 'max-width', 'max-height', 'list-style-type', 'font-size', 'font-weight'],
];

let frame;
afterEach(() => frame?.remove());

it('every dialog and popover of the components page, open, is as it was before a page\'s reset (CONTROL: a plain dialog is not)', async function () {
  this.timeout(60000);
  frame = document.createElement('iframe');
  frame.style.cssText = 'width:900px;height:700px';
  frame.src = '/examples/components/index.html';
  document.body.append(frame);
  await new Promise((resolve) => (frame.onload = resolve));
  const { contentDocument: doc, contentWindow: win } = frame;
  const tags = [...doc.querySelectorAll('section.plate:not([data-kind="attribute"])')].map((plate) => `vera-${plate.id}`);
  expect(tags.length > 50, 'CONTROL: the page has its plates').to.equal(true);
  await until(() => win.customElements.get('vera-dialog') && win.customElements.get('vera-menu') && win.customElements.get('vera-tour'), 'the page is defined', 15000);
  await until(() => doc.querySelector('vera-date-picker [popover]') !== null, 'the date picker made its popover', 5000);

  const still = doc.head.appendChild(doc.createElement('style'));
  still.textContent = '*,::before,::after,::backdrop{transition:none!important;animation:none!important}';
  const plain = doc.body.appendChild(doc.createElement('dialog'));
  plain.id = 'plain';
  plain.textContent = 'Plain';

  const changes = [];
  const seen = new Set();
  const nameOf = (el) => el.getAttribute('data-vera-part') ?? el.getAttribute('role') ?? el.getAttribute('slot') ?? el.localName;
  for (const popup of doc.querySelectorAll('dialog, [popover]')) {
    const host = [...ancestorsOf(popup)].find((el) => el.localName.startsWith('vera-')) ?? popup;
    const open = () => (popup.localName === 'dialog' ? popup.open : popup.matches(':popover-open'));
    if (open()) continue;
    try {
      if (popup.localName === 'dialog') popup.showModal();
      else popup.showPopover();
    } catch {
      continue;
    }
    if (!open()) continue;
    if (popup !== plain) seen.add(host.localName);
    const bare = popup.closest('[data-vera-look="none"]') !== null;
    /** The popup, and what the component drew or marked in it. */
    const parts = [popup, ...popup.querySelectorAll('[data-vera-part],[role]')];
    const read = () => parts.map((el, i) => (bare ? (i === 0 ? PLACE : []) : LOOK).map((name) => win.getComputedStyle(el).getPropertyValue(name)));
    const before = read();
    for (const [where, css] of Object.entries(RESETS)) {
      const reset = doc.head.insertBefore(doc.createElement('style'), doc.head.firstChild);
      reset.textContent = css;
      const now = read();
      reset.remove();
      const names = bare ? PLACE : LOOK;
      now.forEach((values, i) =>
        values.forEach((value, k) => {
          if (value !== before[i][k]) changes.push(`${popup === plain ? 'plain' : host.localName}${bare ? ' (look none)' : ''} ${nameOf(parts[i])} ${where}: ${names[k]} ${before[i][k]} -> ${value}`);
        }),
      );
    }
    if (popup.localName === 'dialog') popup.close();
    else if (open()) popup.hidePopover();
  }
  const ours = [...new Set(changes.filter((change) => !change.startsWith('plain')))];
  expect(changes.some((change) => change.startsWith('plain dialog in no layer: margin-top')), `${ON}: CONTROL, a plain one changes`).to.equal(true);
  expect(seen.size >= 8, `${ON}: CONTROL, opened: ${[...seen]}`).to.equal(true);
  expect(ours, ON).to.deep.equal([]);
});

function* ancestorsOf(el) {
  for (let at = el.parentElement; at !== null; at = at.parentElement) yield at;
}
