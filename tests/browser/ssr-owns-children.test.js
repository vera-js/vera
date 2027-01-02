/**
 * **What the server writes for a component that owns its children can be read with no script.** With
 * `@verajs/renderer/slots` wired, the server once served such a component's children inside the hidden element for
 * unassigned content, where nothing in the browser takes them out: a badge, a card, tabs, a disclosure and a nav had no
 * text, with scripts on or off. Each kit file here is rendered by the real server, in a worker with slots wired, and its
 * markup is put in a frame that runs no script; the child the page wrote must have a box. CONTROLS, in the same frames:
 * a component with no `<slot>` and no declaration is served with its child in the hidden element and that child has no
 * box, and the same component with the declaration has one.
 */
import { expect } from '@esm-bundle/chai';
import { ON } from './engine.js';
import { until } from './until.js';

const render = (component, children) =>
  new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./workers/ssr-slots.worker.js', import.meta.url), { type: 'module' });
    const done = (fn) => (value) => {
      worker.terminate();
      fn(value);
    };
    worker.onmessage = ({ data }) => (data.ok ? done(resolve)(data.html) : done(reject)(new Error(data.error)));
    worker.onerror = (event) => done(reject)(new Error(event.message ?? 'the worker failed to start'));
    worker.postMessage({ component, children });
  });

let frames = [];
afterEach(() => {
  for (const frame of frames) frame.remove();
  frames = [];
});
/** The served markup in a frame of this origin that may run no script: what a reader with scripts off is given. */
const unscripted = async (markup) => {
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-same-origin');
  frame.width = '600';
  frame.height = '300';
  frame.srcdoc = `<!doctype html><body>${markup}<p id="end">end</p></body>`;
  document.body.append(frame);
  frames.push(frame);
  await until(() => frame.contentDocument?.querySelector('#end') != null, `${ON}: the frame's document to be parsed`, 10000);
  return frame.contentDocument;
};
/** The box of the child the page wrote, marked `data-mine`. */
const boxOf = (doc) => {
  const mine = doc.querySelector('[data-mine]');
  expect(mine, 'the written child is in the served markup').to.not.equal(null);
  const { width, height } = mine.getBoundingClientRect();
  return { width, height, hidden: mine.closest('[hidden]') !== null, text: mine.textContent };
};

const KITS = {
  badge: '<span data-mine>New</span>',
  card: '<p data-mine>Body</p>',
  tabs: '<div slot="tabs"><button data-mine>One</button><button>Two</button></div><section>First</section><section hidden>Second</section>',
  disclosure: '<details open><summary data-mine>More</summary><p>Inside</p></details>',
  nav: '<a href="#home" data-mine>Home</a>',
};

for (const [name, children] of Object.entries(KITS))
  it(`<vera-${name}> served with slots wired: the child the page wrote has a box with no script`, async function () {
    this.timeout(30000);
    const html = await render(`/packages/components/${name}/kit/vera-${name}.js`, children);
    expect(html, html).to.not.match(/<ins\b|data-vm-light|data-vm-unassigned/);
    const box = boxOf(await unscripted(html));
    expect(box.hidden, html).to.equal(false);
    expect(box.width, `${ON}: ${html}`).to.be.above(0);
    expect(box.height, `${ON}: ${html}`).to.be.above(0);
  });

it('CONTROLS: without the declaration the child is served hidden and has no box; with it, it has one', async function () {
  this.timeout(30000);
  const child = '<b data-mine>one</b>';
  const undeclared = await render('/tests/fixtures/ssr/owns-undeclared-ssr.js', child);
  expect(undeclared, 'the hidden element is how it is served').to.match(/<ins hidden="" data-vm-unassigned=""><b data-mine="">one<\/b><\/ins>/);
  const hiddenBox = boxOf(await unscripted(undeclared));
  expect(hiddenBox.text).to.equal('one');
  expect(hiddenBox.hidden).to.equal(true);
  expect(hiddenBox.width, 'the measure reads a hidden child as having no box').to.equal(0);
  expect(hiddenBox.height).to.equal(0);
  const declared = await render('/tests/fixtures/ssr/owns-children-ssr.js', child);
  const shownBox = boxOf(await unscripted(declared));
  expect(shownBox.hidden, declared).to.equal(false);
  expect(shownBox.width, declared).to.be.above(0);
  expect(shownBox.height, declared).to.be.above(0);
});

it('CONTROL: five kits were asked', () => {
  expect(Object.keys(KITS).length).to.equal(5);
});
