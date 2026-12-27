/**
 * **A field's name never answers for the platform.** `form.children` is the field named `children` where there is one, and
 * `document.host` the form of that name. What decides whether an element starts, whose state it reads and which element an event
 * belongs to is read by the platform's own methods (`own-reads.ts`), so neither a form's fields nor a page's named forms change it.
 * Real engines only: jsdom gives no field in place of a form's own property.
 */
import { expect } from '@esm-bundle/chai';
import { wireDirectives as wireKernel } from '../../packages/directives/dist/development/vera-directives-core.js';
import { wireDirectives, activate, deactivate, untrusted, expressions, interactions } from '../../packages/directives/dist/development/vera-directives.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** Started by the kernel, by element. */
const ran = [];
/** Started by the engine: its text is its state's. */
const read = (el) => el.textContent === 'ran';

const GO = `class="run" data-vd-named-ran data-vd-state="{ x: 'ran' }" data-vd-text="x"`;
const P = `<p ${GO}>old</p>`;
const button = (more) => `<button type="button" ${more} ${GO}>old</button>`;
const form = (...names) => `<form>${names.map((name) => `<input name="${name}">`).join('')}${P}</form>`;
/** A form of the page's own, a marked part in it: the part's fields are the form's. */
const inForm = (html) => `<form><b></b><i></i><div data-vd-untrusted>${html}</div></form>`;
const named = (name) => `<form name="${name}">${P}</form>`;

/** [what the marked part holds, its markup, 'later' where it is written after the start] */
const MARKED = [
  ['two fields named parentElement', form('parentElement', 'parentElement'), 'later'],
  ...['parentElement', 'parentNode', 'hasAttribute', 'closest', 'getRootNode'].map((name) => [`a field named ${name}`, form(name), 'later']),
  ['two buttons named children, of the form around it', inForm(button('name="children"') + button('name="children"'))],
  ['a select named children, of the form around it', inForm(`<select name="children"><option ${GO}>old</option></select>`)],
  ['the first and the last child of the form around it', inForm(button('id="firstElementChild" name="lastElementChild"'))],
  ['the first child of the form around it', inForm(button('name="firstElementChild"'))],
  ['what follows the form around it', inForm(button('name="nextElementSibling"'))],
  ['a shadowRoot of the form around it', inForm(`<fieldset name="shadowRoot">${P}</fieldset>`)],
  ['a nodeType of the form around it', inForm(`<input name="nodeType">${P}`)],
  ['a hasAttributes of the form around it', inForm(`<input name="hasAttributes">${P}`)],
  ...['children', 'documentElement', 'getRootNode', 'host', 'contains', 'querySelectorAll'].map((name) => [`a form named ${name}`, `<div data-vd-untrusted>${named(name)}</div>`]),
];

let place;
before(async () => {
  wireKernel({ name: 'named-ran', init: (el) => void ran.push(el) });
  wireDirectives([untrusted, expressions, interactions]);
  activate(document);
});
beforeEach(() => document.body.append((place = document.createElement('div'))));
afterEach(async () => {
  place.remove();
  await wait(0);
});

/** An element of the page's own, added last: it starts only where the batch before it ended well. */
const last = () => {
  place.insertAdjacentHTML('beforeend', `<p id="last" data-vd-named-ran data-vd-state="{ x: 'ran' }" data-vd-text="x">old</p>`);
  return place.lastElementChild;
};

describe('a field or a form named as a property of the platform', () => {
  it('CONTROL: outside a marked part the same markup starts, by both', async () => {
    place.innerHTML = P;
    await wait(20);
    expect(ran.includes(place.firstElementChild) && read(place.firstElementChild)).to.equal(true);
  });

  for (const [what, html, when] of MARKED)
    it(`marked: ${what} starts nothing, and the page goes on`, async () => {
      if (when === 'later') {
        place.innerHTML = '<div data-vd-untrusted></div>';
        await wait(0);
        place.firstElementChild.innerHTML = html;
      } else place.innerHTML = html;
      const after = last();
      await wait(30);
      const inside = [...place.querySelectorAll('.run')];
      expect(inside.length > 0, 'the markup is there').to.equal(true);
      expect(inside.filter((el) => ran.includes(el)).length, 'by the kernel').to.equal(0);
      expect(inside.filter(read).length, 'by the engine').to.equal(0);
      expect(ran.includes(after), 'the page, by the kernel').to.equal(true);
      expect(read(after), 'the page, by the engine').to.equal(true);
    });

  /** Each of these fields is in a form of the page's own, unmarked. */
  for (const name of ['children', 'firstElementChild', 'parentElement', 'nextElementSibling', 'attributes', 'nodeType', 'isConnected'])
    it(`a form of the page with a field named ${name} starts what is in it`, async () => {
      place.innerHTML = form(name);
      const [inside] = place.querySelectorAll('.run');
      await wait(30);
      expect(ran.includes(inside), 'by the kernel').to.equal(true);
      expect(read(inside), 'by the engine').to.equal(true);
      place.replaceChildren();
      await wait(0);
    });

  it('a key no state holds is looked for once up the page, past a form named host', async () => {
    place.innerHTML = `<div data-vd-untrusted>${named('host')}</div><u data-vd-text="nobody">x</u>`;
    const after = last();
    await wait(30);
    expect(read(after)).to.equal(true);
  });

  for (const [what, html] of [['a form named contains', named('contains')], ['a field named getAttribute', `<form><input name="getAttribute"><b>x</b></form>`]])
    it(`a press reaches the page's own handler past ${what}`, async () => {
      place.innerHTML = `<section data-vd-state="{ n: 0 }" data-vd-on-click="{ n: 1 }"><u data-vd-text="n"></u><div data-vd-untrusted>${html}</div></section>`;
      await wait(30);
      const [count, pressed] = [place.querySelector('u'), place.querySelector('b') ?? place.querySelector('u')];
      expect(count.textContent).to.equal('0');
      pressed.click();
      await wait(30);
      expect(count.textContent).to.equal('1');
    });

  /** A page can activate a form itself: a marked part in it still names the form's fields. The host is outside what the page watches. */
  for (const [what, field] of [['nodeType and firstElementChild', 'id="nodeType" name="firstElementChild"'], ['getRootNode', 'name="getRootNode"']])
    it(`an activated form whose marked part names ${what} starts nothing there, and stops whole`, async () => {
      const root = place.attachShadow({ mode: 'open' });
      root.innerHTML = `<form data-vd-state="{ n: 1 }"><u data-vd-text="n">x</u><div data-vd-untrusted>${button(field)}</div><i data-vd-text="n">x</i></form>`;
      const [own] = root.children;
      activate(own);
      expect(read(root.querySelector('.run')), 'the marked one').to.equal(false);
      expect([root.querySelector('u').textContent, root.querySelector('i').textContent]).to.deep.equal(['1', '1']);
      deactivate(own);
    });

  it('a form in a shadow root is no end to it, whatever its field is called', async () => {
    const root = place.attachShadow({ mode: 'open' });
    root.innerHTML = `<form><input name="nextElementSibling"></form><p ${GO}>old</p>`;
    activate(root);
    expect(read(root.querySelector('.run'))).to.equal(true);
    deactivate(root);
  });

  it('a cloak comes off a form with a field named removeAttribute, and what follows it starts', async () => {
    place.innerHTML = `<form data-vd-cloak data-vd-state="{ x: 'ran' }"><input name="removeAttribute">${P}</form>`;
    const after = last();
    await wait(30);
    expect(place.firstElementChild.matches('[data-vd-cloak]')).to.equal(false);
    expect(read(after)).to.equal(true);
  });
});
