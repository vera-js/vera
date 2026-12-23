/**
 * **<vera-tour> in the three engines**: focus, Escape and who has it first, a step beside its target and never over it, a target that
 * is missing or scrolled away, `data-stay-in`, the page's own panel, and everything given back.
 */
import { expect } from '@esm-bundle/chai';
import { sendKeys } from '@web/test-runner-commands';
import '../../packages/components/tour/dist/development/vera-tour.js';
import { ON } from './engine.js';
import { until } from './until.js';

const said = () => [...document.querySelectorAll('[data-vera-announce] > div')].map((node) => node.textContent);
const START = '<button type="button" id="go" data-vera-part="start" hidden>Go</button>';
const STEPS = `<ol><li id="s0"><h3>Data</h3><p>As a file.</p><a data-vera-part="target" href="#export">to</a></li>
  <li id="s1"><h3>Find</h3><p>Type a name.</p><a data-vera-part="target" href="#find">to</a></li><li id="s2"><h3>End</h3></li></ol>`;

let box;
let host;
let events;
const $ = (id) => document.getElementById(id);
const panel = () => host.querySelector(':scope>[data-vera-part="panel"]');
const part = (name) => panel().querySelector(`[data-vera-part="${name}"]`);
const heading = () => panel()?.querySelector('h3')?.textContent;
const isFocused = (node) => document.activeElement === node;
const place = async (inner = STEPS + START, attributes = '') => {
  box.innerHTML = `<button id="export">Export</button><input id="find" aria-label="Find"><vera-tour ${attributes}>${inner}</vera-tour>`;
  host = box.querySelector('vera-tour');
  await until(() => host.hasAttribute('data-vera-tour') && !$('go').hidden, 'the start button to be shown', 4000);
};
beforeEach(() => {
  events = [];
  box = document.body.appendChild(document.createElement('div'));
  for (const type of ['beforetourstep', 'tourstep', 'tourend']) box.addEventListener(type, (event) => events.push([type, event.detail.reason ?? event.detail.index]));
});
afterEach(() => {
  box.remove();
  for (const live of document.querySelectorAll('[data-vera-announce]')) live.replaceChildren();
});

it('goes from step to step, focuses each heading, and at the end puts the nodes and focus back', async () => {
  await place();
  const before = box.innerHTML;
  const title = $('s0').querySelector('h3');
  expect(panel(), 'CONTROL').to.equal(null);
  $('go').click();
  expect(panel().matches(':popover-open')).to.equal(true);
  expect(isFocused(title), `${ON}: the author's own heading has focus`).to.equal(true);
  expect([part('count').textContent, part('previous').hidden, part('next').hidden, part('done').hidden]).to.deep.equal(['1 of 3', true, false, true]);
  expect([panel().getAttribute('role'), panel().getAttribute('aria-label')]).to.deep.equal(['dialog', 'About: Export. Data']);
  expect([$('export').hasAttribute('data-vera-tour-target'), $('export').getAttribute('aria-details')]).to.deep.equal([true, panel().id]);
  part('next').click();
  expect([heading(), $('s0').contains(title), $('export').hasAttribute('data-vera-tour-target'), $('export').hasAttribute('aria-details')]).to.deep.equal(['Find', true, false, false]);
  expect(panel().getAttribute('aria-label'), 'a name equal to the heading is not said twice').to.equal('Find');
  part('next').click();
  expect([part('next').hidden, part('done').hidden]).to.deep.equal([true, false]);
  part('done').click();
  expect(panel()).to.equal(null);
  expect(isFocused($('go')), `${ON}: focus`).to.equal(true);
  expect(box.innerHTML === before, `${ON}: the page is as it was`).to.equal(true);
  expect(events).to.deep.equal([['beforetourstep', 0], ['tourstep', 0], ['beforetourstep', 1], ['tourstep', 1], ['beforetourstep', 2], ['tourstep', 2], ['tourend', 'done']]);
});

it('the count is in the page\'s numerals and its plural form (CONTROL: "1 of 3" in English)', async () => {
  await place(STEPS + START, 'lang="ar-EG" count-message="{number} من {count}"');
  $('go').click();
  expect(part('count').textContent).to.equal('١ من ٣');
  host.querySelector('[data-vera-part="close"]')?.click();
  await place(STEPS + START, 'lang="de" count-message="Schritt {number} von {count}" count-message-other="Schritt {number} von {count} Schritten"');
  $('go').click();
  expect(part('count').textContent).to.equal('Schritt 1 von 3 Schritten');
});

it('Escape ends it, after a page that took the key and not from another open dialog (CONTROL: the last press)', async () => {
  await place();
  $('go').click();
  const take = (event) => event.preventDefault();
  $('find').addEventListener('keydown', take);
  $('find').focus();
  await sendKeys({ press: 'Escape' });
  expect(panel() !== null, 'the field took it').to.equal(true);
  $('find').removeEventListener('keydown', take);
  const other = box.appendChild(document.createElement('dialog'));
  other.innerHTML = '<input>';
  other.show();
  other.firstElementChild.focus();
  await sendKeys({ press: 'Escape' });
  expect(panel() !== null, 'the other dialog has it').to.equal(true);
  other.close();
  $('find').focus();
  await sendKeys({ press: 'Escape' });
  expect(panel(), 'CONTROL').to.equal(null);
  expect(isFocused($('find')), `${ON}: focus that is in the page stays there`).to.equal(true);
  expect(events.at(-1)).to.deep.equal(['tourend', 'escape']);
});

it("an open popover of the page closes on Escape and the tour stays (CONTROL: the next Escape ends it)", async () => {
  await place();
  $('go').click();
  const list = box.appendChild(document.createElement('div'));
  list.popover = 'auto';
  list.textContent = 'a list';
  list.showPopover();
  await sendKeys({ press: 'Escape' });
  await until(() => !list.matches(':popover-open'), 'the list to close', 4000);
  expect(panel() !== null, `${ON}: one press, one thing`).to.equal(true);
  await sendKeys({ press: 'Escape' });
  expect(panel(), 'CONTROL').to.equal(null);
});

it('the step does not show its target\'s link, with the look off too (CONTROL: the list, before it starts, does)', async () => {
  for (const attributes of ['', 'data-vera-look="none"']) {
    await place(undefined, attributes);
    const link = $('s0').querySelector('a');
    expect(link.checkVisibility(), 'CONTROL').to.equal(true);
    $('go').click();
    expect([panel().contains(link), link.checkVisibility()], `${ON} ${attributes}`).to.deep.equal([true, false]);
    host.end?.();
  }
});

it("a focused target shows the engine's focus ring, not our outline (CONTROL: ours when it is not focused)", async () => {
  await place();
  const outline = () => {
    const { outlineStyle, outlineWidth, outlineColor, outlineOffset } = getComputedStyle($('find'));
    return [outlineStyle, outlineWidth, outlineColor, outlineOffset].join(' ');
  };
  $('find').focus();
  const ring = outline();
  $('find').blur();
  const none = outline();
  expect(ring === none, 'CONTROL: the engine draws a ring').to.equal(false);
  host.start(1);
  const ours = outline();
  expect([ours === ring, ours === none], `${ON}: CONTROL: ${ours}`).to.deep.equal([false, false]);
  $('find').focus();
  expect(outline()).to.equal(ring);
});

it('a target far down is scrolled into view first, and the step does not cover it', async () => {
  await place();
  $('export').style.cssText = 'position:absolute;top:3000px;left:200px';
  $('go').click();
  await until(() => panel().hasAttribute('data-placement'), 'the placement', 4000);
  const [a, b] = [$('export').getBoundingClientRect(), panel().getBoundingClientRect()];
  expect(a.top >= 0 && a.bottom <= innerHeight, `${ON}: in view, at ${a.top}`).to.equal(true);
  expect(b.top >= a.bottom || b.bottom <= a.top || b.left >= a.right || b.right <= a.left, `${ON}: ${JSON.stringify([a, b])}`).to.equal(true);
  expect(getComputedStyle($('export')).outlineStyle).to.equal('solid');
  host.end();
  expect(getComputedStyle($('export')).outlineStyle, 'CONTROL').to.equal('none');
  scrollTo(0, 0);
});

it('a target that is not there or not shown leaves the step in the middle, and the tour goes on', async () => {
  await place();
  $('export').hidden = true;
  $('go').click();
  const rect = panel().getBoundingClientRect();
  expect(Math.abs(rect.left + rect.width / 2 - document.documentElement.clientWidth / 2) < 20, `${ON}: ${rect.left}`).to.equal(true);
  expect(panel().hasAttribute('data-placement')).to.equal(false);
  part('next').click();
  expect([heading(), panel().hasAttribute('data-placement')], 'CONTROL: the next one is placed').to.deep.equal(['Find', true]);
});

it('data-stay-in keeps focus in the field and says the step', async () => {
  await place(STEPS.replace('id="s1"', 'id="s1" data-stay-in') + START);
  $('go').click();
  expect(isFocused($('find')), 'CONTROL').to.equal(false);
  part('next').click();
  expect(isFocused($('find')), `${ON}: focus`).to.equal(true);
  await until(() => said().some((text) => text.includes('2 of 3') && text.includes('Type a name.')), 'it to be said', 4000);
});

it('the page can refuse a step, show its target first, or start at another one', async () => {
  await place();
  host.addEventListener('beforetourstep', (event) => event.preventDefault(), { once: true });
  expect([host.start(), panel()], 'refused').to.deep.equal([false, null]);
  expect([host.start(9), host.start(-1), panel()], 'no such step').to.deep.equal([false, false, null]);
  $('export').hidden = true;
  host.addEventListener('beforetourstep', () => ($('export').hidden = false), { once: true });
  expect(host.start()).to.equal(true);
  expect($('export').hasAttribute('data-vera-tour-target')).to.equal(true);
  expect([host.start(2), heading()]).to.deep.equal([true, 'End']);
  host.end();
  expect(events.at(-1)).to.deep.equal(['tourend', 'script']);
});

it("the page's own panel is used and given back, and a part of the same name in a step is not ours", async () => {
  const inStep = '<button type="button" data-vera-part="next" id="inner">slide</button>';
  await place(
    `${STEPS.replace('<p>As a file.</p>', inStep)}${START}<div data-vera-part="panel" id="mine" hidden><div data-vera-part="step"></div><button type="button" data-vera-part="next" id="onward">n</button></div>`,
  );
  const before = box.innerHTML;
  $('go').click();
  expect([panel().id, $('mine').hidden, $('mine').contains($('inner'))]).to.deep.equal(['mine', false, true]);
  $('inner').click();
  expect([heading(), $('inner').hidden], "the step's own button is its own").to.deep.equal(['Data', false]);
  $('onward').click();
  expect(heading(), 'CONTROL').to.equal('Find');
  host.end();
  expect($('mine').hidden && !$('mine').hasAttribute('popover') && !$('mine').hasAttribute('role')).to.equal(true);
  expect(box.innerHTML, `${ON}: the page is as it was`).to.equal(before);
});

it('taken out while it runs: the nodes are home, the target is free and the start button is hidden again', async () => {
  await place();
  $('go').click();
  const go = $('go');
  const first = $('s0');
  expect(first.querySelector('h3'), 'CONTROL').to.equal(null);
  host.remove();
  await until(() => !host.hasAttribute('data-vera-tour'), 'the release', 4000);
  expect([first.querySelector('h3')?.textContent, panel(), go.hidden, $('export').hasAttribute('data-vera-tour-target')]).to.deep.equal(['Data', null, true, false]);
});

it('previous goes back a step, and close ends it by its own name', async () => {
  await place();
  $('go').click();
  part('next').click();
  part('next').click();
  expect(heading(), 'CONTROL').to.equal('End');
  part('previous').click();
  expect([heading(), part('count').textContent]).to.deep.equal(['Find', '2 of 3']);
  part('close').click();
  expect(panel()).to.equal(null);
  expect(events.at(-1)).to.deep.equal(['tourend', 'close']);
});

it('a refusal while it runs leaves the step that is shown, and a listener may end it there', async () => {
  await place();
  $('go').click();
  host.addEventListener('beforetourstep', (event) => event.preventDefault(), { once: true });
  part('next').click();
  expect([heading(), events.at(-1)]).to.deep.equal(['Data', ['beforetourstep', 1]]);
  host.addEventListener('beforetourstep', () => host.end(), { once: true });
  part('next').click();
  expect([panel(), $('s0').querySelector('h3').textContent]).to.deep.equal([null, 'Data']);
  expect(events.filter(([type]) => type === 'tourend')).to.have.length(1);
  /** The end is told from inside the listener, so this row hears it before the event that listener was on. */
  expect(events.slice(-2), 'no step after the end').to.deep.equal([['tourend', 'script'], ['beforetourstep', 1]]);
});

it("a button of the page's own panel that the page shows in the middle of a tour stays shown", async () => {
  await place(`${STEPS}${START}<div data-vera-part="panel" hidden><div data-vera-part="step"></div><button type="button" data-vera-part="previous">P</button><button type="button" data-vera-part="next">N</button><button type="button" data-vera-part="done" hidden>D</button></div>`);
  $('go').click();
  const done = part('done');
  const next = part('next');
  next.click();
  next.click();
  expect([done.hidden, next.hidden], 'CONTROL: the last step').to.deep.equal([false, true]);
  part('previous').click();
  done.removeAttribute('hidden');
  host.end();
  expect(done.hidden, 'the page showed it').to.equal(false);
  expect(next.hidden, 'CONTROL: given back').to.equal(false);
});
