/**
 * A page parsed in pieces, as it comes over a network: `<vera-select>` in the page before its options are, beside a native select with the
 * same markup in the same form. Written into a frame by `document.write`, which is the engine's own parser, cut where the row says.
 */
import { expect } from '@esm-bundle/chai';
import { ENGINE } from './engine.js';
import { frameSays } from './frame-says.js';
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
 * 200 ms between the two. On a busy machine it came with every frame left too (Linux, CI: 2 of 6 rows), so on WebKit a row whose script never ran
 * begins anew in another frame. Three frames in a row were lost to it there once (2026-12-27, one row of six), so it may begin anew five times.
 */
const TURNS = ENGINE?.name === 'WebKit' ? 6 : 1;
class NeverRan extends Error {}
const opened = () => document.body.appendChild(document.createElement('iframe'));
after(() => {
  for (const frame of document.querySelectorAll('iframe')) frame.remove();
});

const read = (form, name) => {
  const element = form.querySelector(`[name="${name}"]`);
  return {
    options: [...element.options].map((option) => [option.value, option.label, (option.group ?? option.closest?.('optgroup')?.label) || null]),
    value: element.value,
    sent: new form.ownerDocument.defaultView.FormData(form).getAll(name),
  };
};

/** Waits until the select's script has run in the frame. To be asked for before the script is written, so it can say what the frame met. */
const definedIn = (frame) => {
  const says = frameSays(frame);
  return async () => {
    try {
      await until(() => frame.contentWindow.customElements.get('vera-select'), () => `the select is defined in the frame; ${says()}`, TURNS === 1 ? 15000 : 5000);
    } catch (error) {
      throw new NeverRan(error.message);
    }
  };
};

/** A page in a frame of its own, as far as the select's script has run and the parser is in its list. */
const begun = async (first, rest, when) => {
  const frame = opened();
  const page = frame.contentDocument;
  page.open();
  const defined = definedIn(frame);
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
  return { page, vera };
};
const inTurns = async (begin) => {
  for (let turn = 1; ; turn++) {
    try {
      return await begin();
    } catch (error) {
      if (turn === TURNS || !(error instanceof NeverRan)) throw error;
    }
  }
};

for (const [name, [first, rest]] of Object.entries(LISTS))
  for (const when of ['before the element', 'half way in its list'])
    it(`${name}, the script landing ${when}: listed, chosen, sent and reset as a native select's`, async function () {
      this.timeout(45000);
      const { page, vera } = await inTurns(() => begun(first, rest, when));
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
  this.timeout(45000);
  const page = await inTurns(async () => {
    const frame = opened();
    const its = frame.contentDocument;
    its.open();
    const defined = definedIn(frame);
    its.write(`<!doctype html><title>cleared</title><body><form><vera-select name="vera"><option value="a">Alpha</option><option value="c" selected>Gamma</option></vera-select></form>${SCRIPT}`);
    its.close();
    await defined();
    return its;
  });
  const vera = page.querySelector('vera-select');
  const form = page.querySelector('form');
  await until(() => vera.shadowRoot?.querySelector('[part="trigger"]'), 'it is drawn', 5000);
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
