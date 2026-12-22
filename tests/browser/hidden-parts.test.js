/**
 * **`hidden` hides a part the author can hide**, in the engines. A sheet that gives an element a `display` outranks the
 * engine's own `[hidden]{display:none}`, so each rule here is keyed to leave a hidden element alone (`SHOWN`, from
 * `@verajs/components-utils`): a scheduler's month lists and days, a step's note, a virtual list's rows across and in a
 * grid, the stepper's buttons (input's README: "A hidden part stays hidden") and a split view's collapsed pane, which kept
 * an invisible box beside the open one; a chip group and its list, a tablist, a pagination's form, a disclosure's summary, an
 * avatar's picture and a dialog's handle. `tests/component-hidden-sweep.test.mjs` reads every sheet for one that forgets. Each row reads the part's display shown first (its CONTROL: the rule applies),
 * then hidden; `hidden="until-found"` keeps the box where find-in-page needs it.
 */
import { expect } from '@esm-bundle/chai';
import { flush, wire } from '../../packages/core/dist/development/vera.js';
import { renderer } from '../../packages/renderer/dist/development/vera-renderer.js';
import '../../packages/components/scheduler/dist/development/vera-scheduler.js';
import '../../packages/components/steps/dist/development/vera-steps.js';
import '../../packages/components/virtual-list/dist/development/vera-virtual-list.js';
import '../../packages/components/split-view/dist/development/vera-split-view.js';
import '../../packages/components/input/dist/development/vera-input.js';
import '../../packages/components/chip-group/dist/development/vera-chip-group.js';
import '../../packages/components/tabs/dist/development/vera-tabs.js';
import '../../packages/components/pagination/dist/development/vera-pagination.js';
import '../../packages/components/disclosure/dist/development/vera-disclosure.js';
import '../../packages/components/avatar/dist/development/vera-avatar.js';
import '../../packages/components/dialog/dist/development/vera-dialog.js';
import { stepper } from '../../packages/components/input/dist/development/vera-input-stepper.js';
import { ON } from './engine.js';

wire([renderer, stepper]);

let box;
const mount = async (inner) => {
  box = document.body.appendChild(document.createElement('div'));
  box.innerHTML = inner;
  flush();
  await new Promise((settled) => requestAnimationFrame(() => requestAnimationFrame(settled)));
  flush();
  return box;
};
const frames = () => new Promise((settled) => requestAnimationFrame(() => requestAnimationFrame(settled)));
const display = (node) => getComputedStyle(node).display;
afterEach(() => box?.remove());

/** Shown: the rule's own display (the CONTROL that it applies); hidden: none; until-found: the box stays. */
const holds = async (node, shown, label) => {
  expect(display(node), `${ON}: CONTROL, ${label} shown`).to.equal(shown);
  node.setAttribute('hidden', 'until-found');
  await frames();
  expect(display(node), `${ON}: ${label} hidden="until-found" keeps its box`).to.equal(shown);
  node.setAttribute('hidden', '');
  await frames();
  expect(display(node), `${ON}: ${label} hidden`).to.equal('none');
};

it("a step's note: hidden hides it", async () => {
  await mount('<ol data-vera-steps role="list" aria-label="Checkout"><li aria-current="step">Address <span data-vera-part="note">Optional</span></li><li>Payment</li></ol>');
  await holds(box.querySelector('[data-vera-part="note"]'), 'block', 'the note');
});

it("a month scheduler's list of days and a day of the author's: hidden hides them", async () => {
  await mount('<vera-scheduler view="month" date="2026-12-03" aria-label="Posts" lang="en"><ol><li data-day="2026-12-03"><h3>3 December</h3><ul><li><a href="#e">Offsite</a></li></ul></li></ol></vera-scheduler>');
  const day = box.querySelector('li[data-day="2026-12-03"]');
  await holds(day, 'flex', 'the day');
  await holds(box.querySelector('vera-scheduler > ol'), 'grid', 'the list of days');
});

for (const [label, attributes, shown] of [['across', 'orientation="horizontal"', 'flex'], ['in a grid', 'columns="3"', 'grid']]) {
  it(`a virtual list's rows ${label}: hidden hides them`, async () => {
    await mount(`<vera-virtual-list count="20" estimate="32" ${attributes} aria-label="Files" style="block-size:10rem;inline-size:20rem"><ul></ul></vera-virtual-list>`);
    await holds(box.querySelector('vera-virtual-list > ul'), shown, `the rows ${label}`);
  });
}

it("the stepper's buttons: hidden hides them, as input's README promises", async () => {
  await mount('<label>n <vera-input><input type="number"></vera-input></label>');
  for (const name of ['step-down', 'step-up']) {
    const button = box.querySelector(`[data-vera-part="${name}"]`);
    expect(button === null, `${ON}: CONTROL, the stepper is there`).to.equal(false);
    await holds(button, 'block', name);
  }
});

it("a split view's collapsed pane, hidden by the author, leaves no box", async () => {
  await mount('<vera-split-view sizes="200px 1fr" style="display:flex;inline-size:800px;block-size:200px"><nav data-vera-collapsible>A</nav><main>B</main></vera-split-view>');
  /** By tag: the view puts its divider between the panes, and takes it out once one pane is left. */
  const [pane, other] = ['nav', 'main'].map((tag) => box.querySelector(`vera-split-view > ${tag}`));
  pane.setAttribute('data-vera-collapsed', '');
  await frames();
  expect([pane.getAttribute('data-vera-shut'), pane.getAttribute('hidden'), display(pane)], `${ON}: CONTROL, collapsed to nothing, the box kept for find-in-page`).to.deep.equal(['all', 'until-found', 'block']);
  pane.setAttribute('hidden', '');
  await frames();
  expect([display(pane), pane.getBoundingClientRect().width], `${ON}: collapsed, then hidden by the author`).to.deep.equal(['none', 0]);
  other.setAttribute('hidden', '');
  await frames();
  expect(display(other), `${ON}: CONTROL, an open pane hidden by the author`).to.equal('none');
});

for (const [label, markup, part, shown] of [
  ['a chip group', '<vera-chip-group><button>a</button></vera-chip-group>', 'vera-chip-group', 'flex'],
  ["a chip group's <ul>", '<vera-chip-group><ul><li>a</li></ul></vera-chip-group>', 'ul', 'flex'],
  ["a chip group's <ol>", '<vera-chip-group><ol><li>a</li></ol></vera-chip-group>', 'ol', 'flex'],
  ["a tab set's list of tabs", '<vera-tabs><div slot="tabs"><button value="a">A</button><button value="b">B</button></div><section>1</section><section>2</section></vera-tabs>', '[slot="tabs"]', 'flex'],
  ["a pagination's form", '<nav data-vera-pagination aria-label="Pages"><ul><li><a href="#1">1</a></li></ul><form><label>Page <input></label></form></nav>', 'form', 'flex'],
  ["a disclosure's summary", '<details data-vera-disclosure><summary>More</summary>text</details>', 'summary', 'flex'],
  ["an accordion's summary", '<div data-vera-accordion><details><summary>More</summary>text</details></div>', 'summary', 'flex'],
  ["an avatar's picture", '<vera-avatar><img alt="Ada" src="data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA="></vera-avatar>', 'img', 'block'],
  ["a dialog's handle", '<vera-dialog nonmodal open><dialog aria-label="Panel"><div data-vera-part="handle"></div>text</dialog></vera-dialog>', '[data-vera-part="handle"]', 'grid'],
])
  it(`${label}: hidden hides it`, async () => {
    await mount(markup);
    await holds(box.querySelector(part), shown, label);
  });
