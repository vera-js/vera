import { expect } from '@esm-bundle/chai';
import { wire } from '@verajs/core';
import { VeraSelect } from '@vera-components/select';
import { keyframeRegistry } from '../../../packages/motion/dist/development/vera-motion-internal.js';

/**
 * **The production pass loaded the production bundles** (run only by `VERA_DIST=production`, which serves this folder).
 * A minified function's source is one line and a development bundle's is formatted, so a function with no newline in
 * its source came from a `.min.js`. Three ways in, each read: core by its bare specifier, a component by its own, and
 * a module a test imports by its `dist/development/` path, which the pass serves minified. Run in a development pass,
 * every row here is red, which is how it was shown able to fail.
 */
const minified = (fn) => typeof fn === 'function' && !String(fn).includes('\n');

it('core, by its bare specifier, is the minified bundle', () => {
  expect(minified(wire), 'wire() came from dist/development: the pass is not reading production').to.equal(true);
  const core = performance.getEntriesByType('resource').map((entry) => new URL(entry.name).pathname).filter((path) => path.includes('/packages/core/'));
  expect(core.length, 'no request for core was seen, so the path check reads nothing').to.be.greaterThan(0);
  expect(core.every((path) => path.endsWith('/dist/vera.min.js')), `core loaded from ${core.join(', ')}`).to.equal(true);
});

/** A class's source keeps the newlines its template literals hold, minified or not, so a component is read by where it was loaded from. */
it('a component, by its bare specifier, is the minified bundle', () => {
  expect(customElements.get('vera-select'), "<vera-select> is not select's own class").to.equal(VeraSelect);
  const select = performance.getEntriesByType('resource').map((entry) => new URL(entry.name).pathname).filter((path) => path.includes('/packages/components/select/'));
  expect(select.length, 'no request for select was seen, so the path check reads nothing').to.be.greaterThan(0);
  expect(select.every((path) => path.endsWith('/dist/vera-select.min.js')), `select loaded from ${select.join(', ')}`).to.equal(true);
});

/** A page that reads these imports them by the path itself, where the runner rewrites nothing. */
it('the paths /demo-markups answers with are the minified bundles', async () => {
  const demos = await (await fetch('/demo-markups')).json();
  const paths = demos.flatMap(({ modules, wires }) => [...modules, ...wires.map(({ from }) => from)]);
  expect(paths.length, 'no path was answered, so the check reads nothing').to.be.greaterThan(80);
  expect(demos.some(({ wires }) => wires.length > 0), 'no demo wires a module of its own, so that half is not read').to.equal(true);
  expect(paths.filter((path) => !/^packages\/components\/[a-z-]+\/dist\/[a-z-]+\.min\.js$/.test(path))).to.deep.equal([]);
});

it("a test's own dist/development import is served minified", () => {
  expect(minified(keyframeRegistry.ensureProperty), 'vera-motion-internal came from dist/development').to.equal(true);
});
