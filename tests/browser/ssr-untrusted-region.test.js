import { expect } from '@esm-bundle/chai';
import { coveredIn } from '../../packages/ssr/dist/vera/cover.js';

/**
 * **An end tag a browser ignores ends no `data-vd-untrusted` region**, in the engines: `</span>` and `</x-box>` do nothing
 * while a `<p>` or an `<li>` stands open inside their element, so what follows is still inside it. Nor does one that ends
 * its element and leaves another of it open. The server reads the
 * same markup without a tree (`packages/ssr/src/vera/cover.ts`), and `tests/ssr-untrusted-fuzz.test.mjs` holds it to a
 * parser over thousands of pages; this row holds the parser's rule to the engines, once each way.
 */
const PAGES = [
  ['</span> over an open <p>', '<span data-vd-untrusted><p></span><x-c></x-c>', true],
  ['</x-box> over an open <li>', '<x-box data-vd-untrusted><li></x-box><x-c></x-c>', true],
  ['</form> after a <b> the form took with its <p>: the <b> opens again inside it and stays', '<p><b><form data-vd-untrusted>a</form><x-c></x-c>', true],
  ['</form> after a <b> that closed', '<p><b>a</b></p><form data-vd-untrusted>a</form><x-c></x-c>', false],
  ['</ul> whose <ul> a <button> already ended, over a marked <li>', '<button><ul data-vd-untrusted><li><button></button></li><li data-vd-untrusted></ul><x-c></x-c>', true],
  ['</div> over an open <p>, which it ends', '<div data-vd-untrusted><p></div><x-c></x-c>', false],
  ['</ul> over an open <li>, which it ends', '<ul data-vd-untrusted><li></ul><x-c></x-c>', false],
];

for (const [what, markup, inside] of PAGES) {
  it(`${what}: the component after it is ${inside ? 'inside' : 'outside'} the region`, () => {
    const parsed = new DOMParser().parseFromString(`<!doctype html><body>${markup}`, 'text/html');
    expect(parsed.querySelector('x-c').closest('[data-vd-untrusted]') !== null, 'the engine').to.equal(inside);
    expect(coveredIn(markup, { _attributes: new Map() }).has(markup.indexOf('<x-c')), 'the server').to.equal(inside);
  });
}
