/**
 * **Components that own their children keep them on a page that wires slots.** `<vera-tabs>`, `<vera-menu>` and
 * `<vera-dialog>` and `<vera-tree>` render no `<slot>` and wire the author's own nodes in place, several of them marked `slot="…"`
 * (`tabs`, `menu`, `trigger`). Each declares `ownsChildren`, so light slots, wired on the page, leaves every authored
 * child where it was written: the same nodes, in the same order, directly under the host, and nothing said. The
 * control: an ordinary light host on the same page that renders a `<slot>` still has its child distributed, so slots
 * is wired and working. Slots captures a host when it initializes and sets aside its unassigned children only at the end
 * of a LATER render pass, so each case is mounted with a rendering neighbor AFTER it, and the row asserts that neighbor
 * rendered: without that later pass a host that dropped `ownsChildren` kept its children too, and the row could not
 * fail. In its own process (wire is global). Runs against both builds.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM, VirtualConsole } from 'jsdom';
import { load } from './dist.mjs';

/** The net's named limit: jsdom cannot parse some CSS an engine accepts (anchor positioning, @scope). */
/** But for the line that a tag goes away, once for a page, which its own package's tests hold. */
const goes = (line) => /-tag-goes\)\s*$/.test(line);
const said = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('error', (...args) => said.push(String(args[0])));
virtualConsole.on('warn', (...args) => goes(String(args[0])) || said.push(String(args[0])));
virtualConsole.on('jsdomError', (error) => {
  if (!/^Could not parse CSS stylesheet/.test(error.message)) said.push(String(error.stack ?? error));
});
console.warn = (...args) => goes(String(args[0])) || said.push(String(args[0]));
console.error = (...args) => said.push(String(args[0]));

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/', pretendToBeVisual: true, virtualConsole });
for (const key of ['window', 'document', 'HTMLElement', 'customElements', 'CSSStyleSheet', 'Node', 'Element', 'DocumentFragment', 'Text', 'Comment', 'ShadowRoot', 'MutationObserver', 'requestAnimationFrame', 'cancelAnimationFrame', 'Event', 'CustomEvent'])
  globalThis[key] = dom.window[key];
const doc = dom.window.document;
/** jsdom has none, and it lays nothing out: `<vera-virtual-list>` only has to find one. */
dom.window.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const { init, html, wire, flush } = await load('core');
const { renderer } = await load('renderer');
const { slots } = await load('renderer/slots');
wire([renderer, slots]);
await load('vera-components/tabs');
await load('vera-components/menu');
await load('vera-components/dialog');
await load('vera-components/tree');
await load('vera-components/toolbar');
await load('vera-components/toast');
await load('vera-components/alert');
await load('vera-components/progress');
await load('vera-components/range');
await load('vera-components/relative-time');
await load('vera-components/local-time');
await load('vera-components/format-number');
await load('vera-components/sortable-list');
await load('vera-components/transfer-list');
await load('vera-components/file-input');
await load('vera-components/tag-input');
await load('vera-components/listbox');
await load('vera-components/otp-input');
await load('vera-components/kanban');
await load('vera-components/virtual-list');
await load('vera-components/mention-input');

/** The control: an ordinary light slots host, its default slot filled from the author's children. */
customElements.define('own-children-control', class extends HTMLElement {
  connectedCallback() {
    init(this, () => () => html`<main><slot></slot></main>`);
  }
});

const settle = async () => {
  for (let i = 0; i < 3; i++) {
    flush();
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};
/** A host attribute a case needs to say nothing (a toolbar is named on its host). */
const HOST_ATTRIBUTES = { 'vera-toolbar': ' aria-label="Formatting"', 'vera-kanban': ' aria-label="Work"', 'vera-virtual-list': ' aria-label="Rows" count="2"' };
const mount = async (tag, inner) => {
  const holder = doc.createElement('div');
  holder.innerHTML = `<${tag}${HOST_ATTRIBUTES[tag] ?? ''}>${inner}</${tag}><own-children-control><b>after</b></own-children-control>`;
  doc.body.append(holder);
  const host = holder.firstElementChild;
  const after = holder.lastElementChild;
  const authored = [...host.children];
  await settle();
  return { host, after, authored };
};

const CASES = {
  'vera-tabs':
    '<div slot="tabs"><button type="button" value="a">A</button><button type="button" value="b">B</button></div>' +
    '<section data-value="a">Pa</section><section data-value="b">Pb</section>',
  'vera-menu': '<button slot="trigger">Actions</button><div slot="menu"><button value="rename">Rename</button><button value="copy">Copy</button></div>',
  'vera-dialog': '<button slot="trigger">Edit</button><dialog><h2>Edit profile</h2><form method="dialog"><button value="save">Save</button></form></dialog>',
  'vera-tree': '<ul aria-label="Files"><li><span>src</span><ul><li><span>index.ts</span></li></ul></li><li><span>README.md</span></li></ul>',
  'vera-transfer-list': '<ul><li><label><input type="checkbox" name="cols" value="a" checked> One</label></li></ul><ul data-vera-part="chosen"></ul>',
  'vera-sortable-list': '<ul><li><button type="button" data-vera-part="handle" aria-label="Move Milk"></button> Milk</li></ul>',
  'vera-listbox': '<ul aria-label="Letters"><li><label><input type="checkbox" name="n" value="a"> a</label></li></ul>',
  'vera-toolbar': '<button type="button" aria-pressed="false">Bold</button><hr><button type="button">Undo</button><input aria-label="Find">',
  'vera-alert': '<h3>Storage almost full</h3><p>2% left.</p><button type="button" data-vera-part="close">Dismiss</button>',
  'vera-toast': '<div data-duration="none">Saved</div><div data-duration="none">Published</div>',
  'vera-progress': '<label for="own-progress">Upload</label><span data-vera-part="value"></span><progress id="own-progress" value="0.5"></progress>',
  'vera-range': '<label for="own-range">Volume</label><span data-vera-part="value"></span><input id="own-range" type="range">',
  'vera-relative-time': '<time datetime="2016-03-01">March 1, 2016</time>',
  'vera-local-time': '<time datetime="2016-03-01">March 1, 2016</time>',
  'vera-format-number': '<data value="1234.5">1234.5</data>',
  'vera-file-input': '<label>Photos <input type="file" name="photos"></label><ul data-vera-part="list"></ul>',
  'vera-tag-input': '<ul data-vera-part="list"><li><label><input type="checkbox" name="t" value="css" checked> css</label></li></ul><label>Add <input name="t"></label>',
  'vera-kanban':
    '<section aria-labelledby="own-todo"><h3 id="own-todo">To do</h3><ul data-column="todo"><li><button type="button" data-vera-part="handle" aria-label="Move A"></button> A</li></ul></section>',
  'vera-virtual-list': '<ul></ul>',
  'vera-mention-input': '<label>Comment <textarea></textarea></label><datalist><option value="ann">Ann</option></datalist>',
  'vera-otp-input': '<label>Code <input name="code" autocomplete="one-time-code" inputmode="numeric" maxlength="6"></label>',
};

test('CONTROL: slots is wired: an ordinary light host on this page has its children distributed into its slot', async () => {
  said.length = 0;
  const { host } = await mount('own-children-control', '<b>one</b><b>two</b>');
  assert.equal(host.querySelectorAll('main b').length, 2, 'both children distributed into the slot position');
  assert.deepEqual(said, []);
  host.parentNode.remove();
});

for (const [tag, inner] of Object.entries(CASES))
  test(`${tag} on a page that wires slots keeps every authored child where it was written, and says nothing`, async () => {
    said.length = 0;
    const { host, after, authored } = await mount(tag, inner);
    assert.ok(authored.length >= 1, 'the case authors children');
    assert.equal(after.querySelectorAll('main b').length, 1, `${tag}: the neighbor after it rendered, so a pass ran after its capture`);
    assert.deepEqual(
      [...host.children].filter((el) => authored.includes(el)),
      authored,
      `${tag}: its authored children are still its direct children, the same nodes in the same order`,
    );
    assert.equal(host.querySelector('[data-vm-unassigned]'), null, `${tag}: nothing of its own was set aside as unassigned`);
    assert.deepEqual(said, [], `${tag}: nothing was said`);
    host.parentNode.remove();
  });
