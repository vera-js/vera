import { expect } from '@esm-bundle/chai';
import { SERVER_HTML } from './fixtures/hello-ssr.html.js';

/**
 * **`@verajs/ssr` rendering inside a browser Web Worker, byte-identical to the server.**
 *
 * The package installs ~35 globals — `document`, `window`, `customElements` among them — so it
 * cannot run on a page's main thread without destroying the host's own DOM. A worker has none of
 * them to destroy, which is why that is the supported browser environment and the one this holds.
 *
 * Nothing here is a browser-flavored re-render of what the node suites already cover: the
 * comparison is against `SERVER_HTML`, which is **real `@verajs/ssr` output generated in Node** by
 * `scripts/build-hydration-fixture.mjs` from the same component this renders, and which
 * `npm run gate` re-checks. So a pass means the two environments agree byte-for-byte rather than
 * that the browser produced something plausible.
 *
 * Four defects had to be fixed for this to be possible, and this file fails on each of them
 * separately — see `workers/ssr-render.worker.js`, which deliberately works around none of them.
 * `tests/ssr-shim-host-globals.test.mjs` holds the server half; it cannot hold this one, because on
 * Node the fixed and unfixed code are indistinguishable, which is exactly the property that made
 * the fixes safe.
 */

const render = (options, component) =>
  new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./workers/ssr-render.worker.js', import.meta.url), { type: 'module' });
    const done = (fn) => (value) => {
      worker.terminate();
      fn(value);
    };
    worker.onmessage = ({ data }) =>
      data.ok ? done(resolve)(data.html) : done(reject)(new Error(data.error));
    /**
     * A worker whose module fails to evaluate reports here and nowhere else — without this the
     * suite would report a timeout for `node:crypto` failing to resolve, which names nothing.
     */
    worker.onerror = (event) => done(reject)(new Error(event.message ?? 'the worker failed to start'));
    worker.postMessage({ options, component });
  });

it('renders in a worker byte-for-byte identically to the server', async () => {
  const html = await render();
  expect(html).to.equal(SERVER_HTML);
});

it('applies the per-render location option, which a worker location is too read-only to take', async () => {
  /**
   * The case the whole thing exists for: a static build renders one page per route, each with its
   * own URL. `applyLocation` mutates `globalThis.location` in place, and a worker's real
   * `WorkerLocation` refuses every write — so before the shim installed its own mutable location
   * this threw `Cannot set property href of [object WorkerLocation]`.
   *
   * The component does not read `location`, so the markup is unchanged; what is under test is that
   * asking for a route is possible at all.
   */
  const html = await render({ location: '/users/2?page=3' });
  expect(html).to.equal(SERVER_HTML);
});

it('leaves the host its channel back to the page', async () => {
  /**
   * Asserted rather than assumed, because losing it is silent: `postMessage` is in the shim's inert
   * window-methods list, and a worker whose `postMessage` has been replaced with a no-op renders
   * perfectly and looks exactly like one that crashed. Every other assertion here depends on this
   * one holding, so it is named — a timeout elsewhere would otherwise be diagnosed as a render bug.
   */
  const html = await render();
  expect(html, 'a reply arrived at all').to.be.a('string');
  expect(html.length).to.be.greaterThan(50);
});

it("decodes a named reference outside the six from the standard's table inside the worker", async () => {
  /** The fixture wires the table's module; one a worker could not load would reject the render. */
  const html = await render(undefined, '/tests/fixtures/ssr/named-ref-ssr.js');
  expect(html).to.include('<output>a\u2026b \u00acin c</output>');
});

it('parses a whole page and serves motion\'s first frame into its head inside the worker', async () => {
  /**
   * parsePage and renderMotion import nothing a worker lacks (no node: module), so the page pass runs where the render
   * does. The motion element must be marked and the sheet must land in the head; the rest of the page comes back as
   * written. CONTROL: one element rendered, so a pass that did nothing cannot read as a pass.
   */
  const head = '<!doctype html><html lang="en"><head><title>A &amp; B</title></head>';
  const body = '<body><div data-vd-motion="{ keyframes: { opacity: \'0% 0, 100% 1\' } }">a</div></body></html>';
  const reply = await new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./workers/ssr-render.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => { worker.terminate(); data.ok ? resolve(data) : reject(new Error(data.error)); };
    worker.onerror = (event) => { worker.terminate(); reject(new Error(event.message ?? 'the worker failed to start')); };
    worker.postMessage({ page: head + body });
  });
  expect(reply.rendered).to.equal(1);
  expect(reply.html.startsWith('<!doctype html><html lang="en"><head><title>A &amp; B</title><style data-vm-sheet')).to.equal(true);
  expect(reply.html.includes('data-vm-motion=')).to.equal(true);
  expect(reply.html.endsWith('</body></html>')).to.equal(true);
});
