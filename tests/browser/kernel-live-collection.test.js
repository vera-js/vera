/**
 * **DOES A DIRECTIVE THAT REMOVES A SIBLING STILL LEAVE ITS NEIGHBORS TORN DOWN?**
 *
 * Every subtree walk in the kernel once iterated `node.children`, a LIVE `HTMLCollection`. A
 * directive's `destroy` that removes a sibling — its own cleanup, entirely legal — shifted the
 * collection mid-iteration and the loop skipped an element, leaving its listeners and timers alive
 * on a detached node.
 *
 * **Liveness is specified, and that is not why this file exists.** The node suite proves jsdom
 * behaves this way; the browser suite exists because we do not decide platform behavior by reading
 * the spec either. A `HTMLCollection` that turned out to be snapshotted on some engine would make
 * the node result an accident of the fake DOM, and the fix unnecessary there — worth knowing which.
 *
 * The first assertion is the PLATFORM, so a failure names the engine rather than the kernel.
 */
import { expect } from '@esm-bundle/chai';
import { wireDirectives, trust } from '../../packages/directives/dist/development/vera-directives-kernel.js';
import { until } from './until.js';

let n = 0;
const uniq = (prefix) => `${prefix}${n++}`;

describe('HTMLCollection liveness', () => {
  it('THE PLATFORM: children is live, so removing during iteration skips an element', () => {
    /**
     * Asserted without the kernel at all. If this ever fails on an engine, the kernel's snapshot is
     * unnecessary there and the node suite's result was a jsdom artifact — which is a different
     * finding from "the kernel is broken", and this is where the difference shows.
     */
    const box = document.createElement('div');
    box.innerHTML = '<i>a</i><i>b</i><i>c</i>';
    document.body.appendChild(box);

    const visited = [];
    for (const child of box.children) {
      visited.push(child.textContent);
      if (child.textContent === 'a') child.nextElementSibling.remove();
    }
    box.remove();

    expect(visited, 'the live collection skipped the element after the removed one')
      .to.deep.equal(['a', 'c']);
  });
});

describe('the kernel over that platform behavior', () => {
  it('a destroy that removes its sibling does not skip the next one', async () => {
    const name = uniq('bsib');
    trust(document.body);

    const torn = [];
    const born = [];
    wireDirectives({
      name,
      init: (element, value) => (born.push(value), {
        destroy() {
          torn.push(value);
          if (value === 'one') element.nextElementSibling?.remove();
        },
      }),
    });

    const box = document.createElement('div');
    box.innerHTML = `<span data-vd-${name}="one"></span>`
      + `<span data-vd-${name}="two"></span>`
      + `<span data-vd-${name}="three"></span>`;
    document.body.appendChild(box);
    await until(() => born.length === 3, 'all three activations', 2000);

    /** CONTROL: nothing has torn down yet, so the list below is the teardown and not the boot. */
    expect(torn, 'nothing torn down before removal').to.deep.equal([]);

    box.remove();
    await until(() => torn.length >= 3, 'all three teardowns', 2000);

    expect(torn.slice().sort(), 'every sibling tore down, including the one removed mid-walk')
      .to.deep.equal(['one', 'three', 'two']);
  });

  it('CONTROL: an ordinary teardown still reaches every sibling', async () => {
    /**
     * Keeps the case above from passing on a kernel that had stopped tearing anything down — then
     * "all three" and "none" would both be reported as sorted arrays and only this notices.
     */
    const name = uniq('bplain');
    const torn = [];
    const born = [];
    wireDirectives({ name, init: (element, value) => (born.push(value), { destroy() { torn.push(value); } }) });

    const box = document.createElement('div');
    box.innerHTML = `<span data-vd-${name}="x"></span><span data-vd-${name}="y"></span>`;
    document.body.appendChild(box);
    await until(() => born.length === 2, 'both activations', 2000);
    box.remove();
    await until(() => torn.length >= 2, 'both teardowns', 2000);

    expect(torn.slice().sort()).to.deep.equal(['x', 'y']);
  });
});
