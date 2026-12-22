/**
 * **A root's observer sets up only what is in its own tree when its record is read.** A record is read after its task,
 * and by then the element it names may be in a root the engine does not serve, or off the page: set up there, it has no
 * observer to tear it down. Real engines only: they also deliver the records of a change made under a moved parent AFTER
 * the move, which jsdom does not, so the swapped orders are not seen in the node suite (`tests/directives-move.test.mjs`).
 */
import { expect } from '@esm-bundle/chai';
import { wireDirectives, activate, settled, untrusted } from '../../packages/directives/dist/development/vera-directives.js';

/** What is set up now, and how often each element was: `x=2 in B`. */
const live = new Map();
let setups = [];
wireDirectives([
  untrusted,
  {
    name: 'own-root',
    value: 'literal',
    setup: (el) => {
      const line = `${el.id}=${el.getAttribute('data-vd-own-root')} in ${el.getRootNode().label ?? 'no root'}`;
      const key = {};
      live.set(key, line);
      setups.push(line);
      return () => live.delete(key);
    },
  },
]);

const hosts = [];
const root = (label, served) => {
  const host = document.createElement('div');
  document.body.append(host);
  hosts.push(host);
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.label = label;
  if (served) activate(shadow);
  return shadow;
};
afterEach(async () => {
  for (const host of hosts.splice(0)) {
    host.shadowRoot.replaceChildren();
    host.remove();
  }
  await settled();
  live.clear();
});

const item = (id) => `<p id="${id}" data-vd-own-root="1"></p>`;
const write = ({ x }) => x.setAttribute('data-vd-own-root', '2');
const lift = ({ p }) => p.firstElementChild.removeAttribute('data-vd-untrusted');
const reorder = ({ p, x }) => p.insertBefore(p.lastElementChild, x);
const unset = ({ x }) => x.removeAttribute('data-vd-own-root');
const marked = `<div data-vd-untrusted>${item('x')}</div>`;

/** [what happens, the markup, the change, what is then live once] */
const CHANGES = [
  ['a value written', item('x'), write, ['x=2']],
  ['a marker lifted', marked, lift, ['x=1']],
  ['a child reordered', item('x') + item('y'), reorder, ['x=1', 'y=1']],
  ['an attribute removed', item('x'), unset, []],
];

describe('a container activated while detached', () => {
  it('put in a root nothing else serves, then moved again: a write, a removal and a new value in it are all seen', async () => {
    const box = document.createElement('div');
    box.innerHTML = item('x');
    const x = box.firstElementChild;
    activate(box);
    expect([...live.values()], 'CONTROL: live while detached').to.deep.equal(['x=1 in no root']);
    for (const label of ['first', 'second']) {
      root(label, false).append(box);
      await settled();
      for (const value of ['2', '3']) {
        x.setAttribute('data-vd-own-root', value);
        await settled();
        expect([...live.values()]).to.deep.equal([`x=${value} in ${label}`]);
      }
      x.removeAttribute('data-vd-own-root');
      await settled();
      expect([...live.values()]).to.deep.equal([]);
      x.setAttribute('data-vd-own-root', '1');
      await settled();
      expect([...live.values()]).to.deep.equal([`x=1 in ${label}`]);
    }
  });
});

describe('a change and a move in one task', () => {
  for (const [what, html, change, reads] of CHANGES) {
    const start = async () => {
      /** Observers run in the order they were made: B is made on each side of A, so either root's records come first. */
      const older = root('older', true);
      const at = { A: root('A', true), U: root('U', false), older, newer: root('newer', true), p: document.createElement('div') };
      at.p.innerHTML = html;
      at.A.append(at.p);
      at.x = at.p.querySelector('#x');
      await settled();
      expect(live.size, 'CONTROL: what is not under a marker is live before the change').to.equal(html === marked ? 0 : at.p.childElementCount);
      setups = [];
      return at;
    };
    const now = () => [...live.values()].sort();

    it(`CONTROL: ${what}, and it stays: live once each`, async () => {
      const at = await start();
      change(at);
      await settled();
      expect(now()).to.deep.equal(reads.map((line) => `${line} in A`));
    });
    for (const [order, swap] of [['then', false], ['after', true]]) {
      const both = async (at, move) => {
        for (const step of swap ? [move, change] : [change, move]) step(at);
        await settled();
      };
      it(`${what}, ${order} a move to a root the engine does not serve: nothing is live, nothing was set up`, async () => {
        const at = await start();
        await both(at, () => at.U.append(at.p));
        expect(now()).to.deep.equal([]);
        expect(setups).to.deep.equal([]);
      });
      it(`${what}, ${order} its removal: nothing is live, nothing was set up`, async () => {
        const at = await start();
        await both(at, () => at.p.remove());
        expect(now()).to.deep.equal([]);
        expect(setups).to.deep.equal([]);
      });
      /** KNOWN: a value written AFTER the move is set up twice in the new root (its addition, then its own record of the write). */
      for (const to of ['older', 'newer'])
        it(`${what}, ${order} a move to an ${to} served root: live once each, there`, async () => {
          const at = await start();
          await both(at, () => at[to].append(at.p));
          expect(now()).to.deep.equal(reads.map((line) => `${line} in ${to}`));
          expect(setups.every((line) => line.endsWith(` in ${to}`)), 'never set up anywhere else').to.equal(true);
        });
    }
  }
});
