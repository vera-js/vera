/**
 * **A bound attribute whose name holds a quote binds, as lite binds it** (Brian, 2026-12-20: "match lite").
 *
 * The HTML tokenizer takes `"` and `'` inside an attribute name, and every engine's `setAttribute` takes such a name
 * (Chromium 159, Firefox 159, WebKit 27.2, 2026-12-20); jsdom refuses it, which is why these rows run here and not in
 * the node suite. Before, the renderer's scanner did not read such a name as a binding, so the value was dropped with no
 * word while the server bound it. A hole followed by a quote (`<p ${k}"x">`) is a name built from an expression,
 * refused as before, now with the quote read as part of the name.
 */
import { expect } from '@esm-bundle/chai';
import { renderInto } from '../../packages/renderer/dist/development/vera-renderer.js';

const T = (strings, ...values) => ({ _$litType$: 1, strings: Object.freeze(Object.assign([...strings], { raw: [...strings] })), values });
const into = () => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  return container;
};

it('binds a name holding a double quote, a single quote, or made of a quote alone', () => {
  for (const [strings, name] of [[['<p a"b=', '>t</p>'], 'a"b'], [["<p a'b=", '>t</p>'], "a'b"], [['<p "=', '>t</p>'], '"']]) {
    const container = into();
    renderInto(T(strings, 'v'), container);
    expect(container.querySelector('p').getAttribute(name), name).to.equal('v');
    renderInto(T(strings, 'w'), container);
    expect(container.querySelector('p').getAttribute(name), `${name}, the second render`).to.equal('w');
    container.remove();
  }
});

it('CONTROL: the engine sets each of those names itself', () => {
  const element = document.createElement('p');
  for (const name of ['a"b', "a'b", '"']) {
    element.setAttribute(name, 'x');
    expect(element.getAttribute(name), name).to.equal('x');
  }
});

it('refuses a hole followed by a quote, a name built from an expression', () => {
  const container = into();
  expect(() => renderInto(T(['<p ', '"x">t</p>'], 'k'), container)).to.throw(/name/);
  container.remove();
});
