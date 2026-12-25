/**
 * A page parsed in pieces, as it comes over a network: `<vera-select>` in the page before its options are, beside a native select with the
 * same markup in the same form. Written into a frame by `document.write`, which is the engine's own parser, cut where the row says.
 */
import { expect } from '@esm-bundle/chai';
import { frames, until } from './until.js';

const SCRIPT = `<script type="module" async src="${new URL('./fixtures/select-late.js', import.meta.url)}"></script>`;
const LISTS = {
  'a plain list': ['<option value="a">Alpha</option><option value="b">Be', 'ta</option><option value="c" selected>Gamma</option>'],
  'cut inside a group': [
    '<optgroup label="First"><option value="a">Alpha</option><option value="b">Beta</option>',
    '<option value="c" selected>Gamma</option></optgroup><optgroup label="Second"><option value="d">Delta</option></optgroup>',
  ],
  'nothing selected': ['<option value="a">Alpha</option>', '<option value="b">Beta</option>'],
};
/**
 * Every frame stays until the last row has ended. With a row's frame removed right before the next was opened, WebKit (27.2, Windows) now
 * and then fetched the next one's module and never ran it, with no error: 9 of 408 rows. With the frame left in the page none of 408, nor with
 * 200 ms between the two.
 */
const opened = () => document.body.appendChild(document.createElement('iframe'));
after(() => {
  for (const frame of document.querySelectorAll('iframe')) frame.remove();
});

/**
 * What a frame says of its scripts, read when time runs out: each error and rejection there, a module that did not load among them, and what it
 * has fetched. Called after `document.open`, which takes every listener off the window. A fetch that has not ended is not in the list.
 */
const said = (frame, page) => {
  const win = frame.contentWindow;
  const heard = [];
  /** `contentWindow` is the same proxy whatever window is behind it, so a mark tells: a window put in its place has none. */
  win.marked = true;
  win.addEventListener('error', (event) => heard.push(event.target === win ? `threw ${event.message}` : `did not load ${event.target.src ?? event.target.localName}`), true);
  win.addEventListener('unhandledrejection', (event) => heard.push(`rejected ${event.reason?.message ?? event.reason}`));
  return () => {
    const now = frame.contentWindow;
    const fetched = now.performance.getEntriesByType('resource').map((entry) => `${entry.name.split('/').slice(-2).join('/')} ${entry.responseStatus ?? '?'} at ${Math.round(entry.responseEnd)} ms`);
    return `the select is defined in the frame; it said: ${heard.join('; ') || 'nothing'}; fetched: ${fetched.join(', ') || 'nothing'}; ${page.readyState}, ${page.scripts.length} script(s), ${frame.contentDocument === page ? 'the same document' : 'ANOTHER DOCUMENT'}, ${now.marked ? 'the same window' : 'ANOTHER WINDOW'}, ${Math.round(now.performance.now())} ms old`;
  };
};
const read = (form, name) => {
  const element = form.querySelector(`[name="${name}"]`);
  return {
    options: [...element.options].map((option) => [option.value, option.label, (option.group ?? option.closest?.('optgroup')?.label) || null]),
    value: element.value,
    sent: new form.ownerDocument.defaultView.FormData(form).getAll(name),
  };
};

for (const [name, [first, rest]] of Object.entries(LISTS))
  for (const when of ['before the element', 'half way in its list'])
    it(`${name}, the script landing ${when}: listed, chosen, sent and reset as a native select's`, async function () {
      this.timeout(30000);
      const frame = opened();
      const page = frame.contentDocument;
      page.open();
      const why = said(frame, page);
      const defined = () => until(() => frame.contentWindow.customElements.get('vera-select'), why, 15000);
      page.write('<!doctype html><title>late</title><body>');
      if (when === 'before the element') {
        page.write(SCRIPT);
        await defined();
      }
      page.write(`<form><select name="native">${first}${rest}</select><vera-select name="vera">${first}`);
      const vera = page.querySelector('vera-select');
      expect(vera.querySelectorAll('option').length, 'CONTROL: the parser is in the list').to.be.above(0);
      if (when !== 'before the element') {
        page.head.append(Object.assign(page.createElement('script'), { type: 'module', src: new URL('./fixtures/select-late.js', import.meta.url).href }));
        await defined();
      }
      await until(() => vera.shadowRoot?.querySelector('[part="trigger"]'), 'it is drawn with what there is', 5000);
      const all = page.querySelectorAll('select option').length;
      expect(vera.options.length, 'CONTROL: not all of them are there yet').to.be.below(all);
      page.write(`${rest}</vera-select></form>`);
      page.close();
      await until(() => vera.options.length === all, 'the late ones are read', 5000);

      const form = page.querySelector('form');
      const [native, ours] = [read(form, 'native'), read(form, 'vera')];
      expect(ours.options).to.deep.equal(native.options);
      /** A native select with nothing `selected` takes its first; ours shows its placeholder and sends an empty value or none, as when drawn whole. */
      const chosen = rest.includes('selected');
      expect(ours.value).to.equal(chosen ? native.value : '');
      expect(ours.sent).to.deep.equal(chosen ? native.sent : []);
      if (chosen) expect(ours.sent, 'CONTROL: the native one sends it').to.deep.equal(['c']);

      vera.value = 'a';
      expect(read(form, 'vera').sent, 'CONTROL: another is sent').to.deep.equal(['a']);
      form.reset();
      await until(() => vera.value === ours.value, 'the reset takes it back', 2000);
      expect(read(form, 'vera').sent).to.deep.equal(ours.sent);
    });

it("cleared by '', then its markup changed: a form still sends nothing for it (CONTROL: before, the one `selected`)", async function () {
  this.timeout(30000);
  const frame = opened();
  const page = frame.contentDocument;
  page.open();
  page.write(`<!doctype html><title>cleared</title><body><form><vera-select name="vera"><option value="a">Alpha</option><option value="c" selected>Gamma</option></vera-select></form>${SCRIPT}`);
  page.close();
  const vera = page.querySelector('vera-select');
  const form = page.querySelector('form');
  await until(() => vera.shadowRoot?.querySelector('[part="trigger"]'), 'it is drawn', 15000);
  expect(read(form, 'vera').sent, 'CONTROL').to.deep.equal(['c']);
  vera.value = '';
  vera.insertAdjacentHTML('beforeend', '<option value="d">Delta</option>');
  await until(() => vera.options.length === 3, 'the new option is read', 5000);
  expect([vera.value, read(form, 'vera').sent]).to.deep.equal(['', []]);
});

/** Each read of the markup asks the element for its children: past the limit it throws, so a loop fails the row and does not hang the page. */
it('a trigger of the page’s own, a `selected` and options that come later: a change is read once, and what is drawn wakes no other read', async () => {
  await import('./fixtures/select-late.js');
  const element = document.createElement('vera-select');
  element.innerHTML = '<button type="button" slot="trigger"><span slot="value"></span></button>';
  let reads = 0;
  const { get } = Object.getOwnPropertyDescriptor(Element.prototype, 'children');
  Object.defineProperty(element, 'children', {
    get() {
      if (++reads > 50) throw new Error('the markup is read without end');
      return get.call(this);
    },
  });
  document.body.append(element);
  await frames(3);
  for (const [markup, value] of [['<option value="a">Alpha</option>', ''], ['<option value="b" selected>Beta</option>', 'b'], ['<option value="c">Gamma</option>', 'b']]) {
    const before = reads;
    element.insertAdjacentHTML('beforeend', markup);
    await frames(5);
    expect(reads - before, markup).to.equal(1);
    expect(element.value).to.equal(value);
  }
  expect(element.querySelector('[slot="trigger"]').getAttribute('role'), 'CONTROL: the trigger is stamped').to.equal('combobox');
  element.remove();
});
