/**
 * **DOES RE-OBSERVING A WATCHED TARGET REPLACE ITS OPTIONS AND KEEP THE PENDING RECORDS?**
 *
 * The kernel widens an observer's `attributeFilter` by calling `observe(target, options)` again on a
 * target it already watches, deliberately WITHOUT `disconnect()` first — because `disconnect()`
 * empties the pending record queue, and records are delivered at the microtask checkpoint rather
 * than synchronously. So a page that mutates the DOM and then wires a pack in the SAME TASK used to
 * lose both: the removal (no `destroy`, a live directive left on a detached node) and the addition
 * (the element never activated).
 *
 * **That fix rests on something the PLATFORM decides, so jsdom cannot answer it.** CLAUDE.md is
 * explicit — jsdom is the regression net, never the oracle for anything the platform decides — and
 * the node suite proves only that jsdom honors replace-in-place. If any engine instead treats a
 * second `observe()` as a fresh registration that drops the queue, the kernel needs
 * `takeRecords()` -> process -> re-observe instead, and this file is what would say so.
 *
 * Two layers on purpose: the RAW platform behavior (so a failure names the engine, not the kernel),
 * then the kernel's own path over it.
 */
import { expect } from '@esm-bundle/chai';
import { observe, deactivate, wireDirectives } from '../../packages/directives/dist/development/vera-directives-kernel.js';
import { until } from './until.js';

let n = 0;
const uniq = (prefix) => `${prefix}${n++}`;

describe('MutationObserver: re-observe versus disconnect', () => {
  it('THE CONTROL: disconnect() really does drop the pending queue', async () => {
    /**
     * Asserted first because it is the premise of the whole fix. If an engine did NOT drop records
     * on disconnect, the bug this file guards never existed there, and a green result below would
     * be telling us nothing about the mechanism.
     */
    const host = document.createElement('div');
    document.body.appendChild(host);
    const seen = [];
    const mo = new MutationObserver((records) => seen.push(records.length));
    mo.observe(host, { childList: true });
    host.appendChild(document.createElement('span'));
    mo.disconnect();
    mo.observe(host, { childList: true });
    /** A SENTINEL record after the re-observe: once it is delivered, the queue has been flushed, so a
     *  record that survived the disconnect would have arrived with it. */
    host.appendChild(document.createElement('b'));
    await until(() => seen.length > 0, 'the sentinel record', 2000);
    mo.disconnect();
    host.remove();
    expect(seen, 'only the sentinel arrived: disconnect() emptied the queue on this engine').to.deep.equal([1]);
  });

  it('re-observing a watched target KEEPS the pending records', async () => {
    /** The behavior the kernel depends on. A failure here means this engine needs the
     *  `takeRecords()` fallback and the kernel is currently wrong on it. */
    const host = document.createElement('div');
    document.body.appendChild(host);
    const seen = [];
    const mo = new MutationObserver((records) => { for (const r of records) seen.push(r.type); });
    mo.observe(host, { childList: true });
    host.appendChild(document.createElement('span'));
    /** Re-observe with WIDER options — exactly what widening does — and no disconnect. */
    mo.observe(host, { childList: true, subtree: true, attributes: true });
    await until(() => seen.includes('childList'), 'the record made before the re-observe', 2000);
    mo.disconnect();
    host.remove();
    expect(seen, 'the record made before the re-observe still arrived').to.include('childList');
  });

  it('and the wider options take effect afterwards', async () => {
    /**
     * Replace-in-place has to do BOTH halves: keep the queue AND widen. An engine that kept the
     * queue but ignored the new options would pass the case above while leaving every late-wired
     * directive blind to attribute edits — the failure the derived filter exists to prevent.
     */
    const host = document.createElement('div');
    document.body.appendChild(host);
    const types = [];
    const mo = new MutationObserver((records) => { for (const r of records) types.push(r.type); });
    mo.observe(host, { childList: true });
    mo.observe(host, { childList: true, attributes: true });
    host.setAttribute('data-after', '1');
    await until(() => types.includes('attributes'), 'the attribute record', 2000);
    mo.disconnect();
    host.remove();
    expect(types, 'the attribute edit was seen through the replaced options').to.include('attributes');
  });
});

describe('the kernel over that behavior', () => {
  it('a wire in the SAME TASK as a mutation loses neither record', async () => {
    const name = uniq('bq');
    const log = [];
    wireDirectives({
      name,
      init: () => { log.push('init'); return { destroy() { log.push('destroy'); } }; },
    });

    const box = document.createElement('div');
    document.body.appendChild(box);
    box.innerHTML = `<div data-vd-${name}="1"></div>`;
    await until(() => log.length === 1, 'the first activation', 2000);
    log.length = 0;

    /** Mutate, then wire, with no checkpoint between — the route-change shape. */
    box.innerHTML = `<div data-vd-${name}="2"></div>`;
    wireDirectives({ name: uniq('unrelated'), init: () => ({}) });
    await until(() => log.length >= 2, 'the removal and the addition', 2000);

    box.remove();
    await until(() => log.length >= 3, 'the last teardown', 2000);
    expect(log.slice(0, 2), 'the removal and the addition both survived the widening')
      .to.deep.equal(['destroy', 'init']);
  });

  it('CONTROL: the same sequence without a wire behaves identically', async () => {
    /** Keeps the case above honest. If this control ever differs, the assertion there is measuring
     *  the harness rather than the widening. */
    const name = uniq('bq');
    const log = [];
    wireDirectives({
      name,
      init: () => { log.push('init'); return { destroy() { log.push('destroy'); } }; },
    });

    const box = document.createElement('div');
    document.body.appendChild(box);
    box.innerHTML = `<div data-vd-${name}="1"></div>`;
    await until(() => log.length === 1, 'the first activation', 2000);
    log.length = 0;

    box.innerHTML = `<div data-vd-${name}="2"></div>`;
    await until(() => log.length >= 2, 'the removal and the addition', 2000);

    box.remove();
    await until(() => log.length >= 3, 'the last teardown', 2000);
    expect(log.slice(0, 2)).to.deep.equal(['destroy', 'init']);
  });

  it('a shadow root observed by the kernel is torn down with its host', async () => {
    /** The other half of the queue story: teardown records are delivered on the same path, so a
     *  dropped queue also strands the root. Proven here on a real engine rather than in jsdom. */
    const name = uniq('bs');
    const log = [];
    wireDirectives({ name, init: () => { log.push('init'); return { destroy() { log.push('destroy'); } }; } });

    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `<span data-vd-${name}="1">x</span>`;
    document.body.appendChild(host);
    observe(shadow);
    await until(() => log.includes('init'), 'the activation inside the shadow root', 2000);

    host.remove();
    await until(() => log.includes('destroy'), 'the teardown', 2000);
    /** `deactivate` tears down synchronously, so a second destroy would be in the log on the next line. */
    deactivate(shadow);
    expect(log, 'the directive inside the shadow root was destroyed exactly once')
      .to.deep.equal(['init', 'destroy']);
  });
});
